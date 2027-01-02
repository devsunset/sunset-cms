package com.sunset.cms.author.system.health.service;

import co.elastic.clients.elasticsearch.ElasticsearchClient;
import co.elastic.clients.elasticsearch.cluster.HealthResponse;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.author.system.health.dto.request.SiteHealthRunCreateInternalRequest;
import com.sunset.cms.author.system.health.dto.response.SiteHealthDatabaseInternalResponse;
import com.sunset.cms.author.system.health.dto.response.SiteHealthItemResponse;
import com.sunset.cms.author.system.health.dto.response.SiteHealthRunInternalResponse;
import com.sunset.cms.author.system.health.dto.response.SiteHealthRunResponse;
import com.sunset.cms.author.system.health.dto.response.SiteHealthWorkerInternalResponse;
import com.sunset.cms.author.system.health.mapper.SiteHealthMapper;
import com.sunset.cms.author.system.license.dto.response.LicenseStatusResponse;
import com.sunset.cms.author.system.license.service.LicenseService;
import com.sunset.cms.common.mail.config.CmsMailProperties;
import com.sunset.cms.infra.security.UserPrincipal;
import com.sunset.cms.infra.storage.ObjectStorage;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

/**
 * 사이트 상태 점검. 각 항목을 실제로 호출해 확인하고, 이상 항목은 원인과
 * 조치 안내를 함께 남긴다. 점검 결과는 실행 이력으로 저장한다.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class SiteHealthService {

    private static final String UP = "UP";
    private static final String DEGRADED = "DEGRADED";
    private static final String DOWN = "DOWN";
    private static final String DISABLED = "DISABLED";
    private static final long WORKER_DEGRADED_SECONDS = 600L;
    private static final long WORKER_DOWN_SECONDS = 3600L;
    private static final Duration HTTP_TIMEOUT = Duration.ofSeconds(3);

    private final SiteHealthMapper siteHealthMapper;
    private final ObjectProvider<StringRedisTemplate> stringRedisTemplateProvider;
    private final ObjectProvider<ElasticsearchClient> elasticsearchClientProvider;
    private final ObjectStorage objectStorage;
    private final ObjectMapper objectMapper;
    private final LicenseService licenseService;
    private final CmsMailProperties mailProperties;
    private final ObjectProvider<JavaMailSender> javaMailSenderProvider;

    @Value("${cms.search.engine:${CMS_SEARCH_ENGINE:elasticsearch}}")
    private String searchEngine;

    @Value("${cms.health.publish-base-url:${CMS_HEALTH_PUBLISH_BASE_URL:http://127.0.0.1:8082}}")
    private String publishBaseUrl;

    @Value("${cms.health.author-base-url:${CMS_HEALTH_AUTHOR_BASE_URL:http://127.0.0.1:8081}}")
    private String authorBaseUrl;

    @Value("${spring.mail.username:}")
    private String springMailUsername;

    @Value("${spring.mail.host:}")
    private String springMailHost;

    /** 점검을 실행하고 이력에 저장한 뒤 결과를 반환한다. */
    public SiteHealthRunResponse runCheck(UserPrincipal principal) {
        List<SiteHealthItemResponse> items = new ArrayList<>();
        items.add(probe("database", "데이터베이스", this::checkDatabase));
        items.add(probe("redis", "Redis 캐시", this::checkRedis));
        items.add(probe("search", "검색 엔진", this::checkSearch));
        items.add(probe("storage", "스토리지", this::checkStorage));
        items.add(probe("worker", "worker 후처리 큐", this::checkWorker));
        items.add(probe("publish", "공개 사이트 응답", () -> checkHttp("publish", publishBaseUrl,
                "공개 API(cms-api-publish)가 응답하지 않습니다.",
                "publish 컨테이너/프로세스 상태와 CMS_HEALTH_PUBLISH_BASE_URL 설정을 확인하세요.")));
        items.add(probe("author", "관리자 API 응답", () -> checkHttp("author", authorBaseUrl,
                "관리자 API(cms-api-author)가 응답하지 않습니다.",
                "author 컨테이너/프로세스 상태와 CMS_HEALTH_AUTHOR_BASE_URL 설정을 확인하세요.")));
        items.add(probe("license", "라이선스", this::checkLicense));
        items.add(probe("mail", "메일 발송 설정", this::checkMail));
        String overall = overallStatus(items);
        String checkedBy = principal != null ? principal.userId() : null;
        SiteHealthRunCreateInternalRequest params = new SiteHealthRunCreateInternalRequest(
                null, overall, writeItemsJson(items), checkedBy);
        Long runId = null;
        try {
            runId = siteHealthMapper.insertRun(params);
        } catch (RuntimeException e) {
            // DB 장애 상황에서도 점검 결과 자체는 화면에 보여줘야 한다.
            log.warn("[SITE-HEALTH] 점검 이력 저장 실패: {}", e.getMessage());
        }
        return new SiteHealthRunResponse(runId, overall, checkedBy, LocalDateTime.now(), items);
    }

    /** 가장 최근 점검 결과. 이력이 없으면 null을 반환해 화면이 빈 상태를 보여준다. */
    public SiteHealthRunResponse latest() {
        SiteHealthRunInternalResponse row = siteHealthMapper.selectLatestRun();
        return row == null ? null : toResponse(row);
    }

    public List<SiteHealthRunResponse> recent(Integer rawLimit) {
        int limit = rawLimit == null || rawLimit < 1 ? 20 : Math.min(rawLimit, 100);
        List<SiteHealthRunInternalResponse> rows = siteHealthMapper.selectRecentRuns(limit);
        if (rows == null) {
            return List.of();
        }
        return rows.stream().map(this::toResponse).toList();
    }

    static String overallStatus(List<SiteHealthItemResponse> items) {
        boolean degraded = false;
        for (SiteHealthItemResponse item : items) {
            if (DOWN.equals(item.status())) {
                return DOWN;
            }
            if (DEGRADED.equals(item.status())) {
                degraded = true;
            }
        }
        return degraded ? DEGRADED : UP;
    }

    private SiteHealthItemResponse probe(
            String key, String label, Supplier<SiteHealthItemResponse> check) {
        long started = System.currentTimeMillis();
        try {
            SiteHealthItemResponse item = check.get();
            return new SiteHealthItemResponse(
                    key, label, item.status(), item.detail(), item.cause(), item.action(),
                    System.currentTimeMillis() - started);
        } catch (RuntimeException e) {
            return new SiteHealthItemResponse(
                    key, label, DOWN, "점검 호출이 실패했습니다.",
                    safeMessage(e),
                    "서비스 로그와 연결 설정을 확인한 뒤 다시 점검하세요.",
                    System.currentTimeMillis() - started);
        }
    }

    private SiteHealthItemResponse checkDatabase() {
        SiteHealthDatabaseInternalResponse row = siteHealthMapper.selectDatabaseProbe();
        if (row == null || row.probe() == null || row.probe() != 1) {
            return item(DOWN, "DB 쿼리 응답이 없습니다.",
                    "데이터베이스 연결이 끊겼거나 응답이 없습니다.",
                    "DB 컨테이너/프로세스와 접속 설정(SPRING_DATASOURCE_*)을 확인하세요.");
        }
        return item(UP,
                "데이터베이스 " + row.databaseName() + " 응답 정상, 활성 연결 "
                        + row.activeConnections() + "개",
                null, null);
    }

    private SiteHealthItemResponse checkRedis() {
        StringRedisTemplate template = stringRedisTemplateProvider.getIfAvailable();
        if (template == null) {
            return item(DISABLED, "Redis가 구성되지 않아 캐시 없이 동작합니다.",
                    "설치 옵션에서 Redis를 사용하지 않도록 선택된 상태입니다.",
                    "캐시가 필요하면 설치 옵션에서 Redis를 켜고 재배포하세요.");
        }
        String pong = null;
        if (template.getConnectionFactory() != null) {
            try (org.springframework.data.redis.connection.RedisConnection connection =
                    template.getConnectionFactory().getConnection()) {
                pong = connection.ping();
            }
        }
        if (!"PONG".equalsIgnoreCase(pong)) {
            return item(DOWN, "Redis PING 응답이 없습니다.",
                    "Redis 서버가 중단됐거나 연결 설정이 맞지 않습니다.",
                    "Redis 컨테이너/프로세스와 SPRING_DATA_REDIS_* 설정을 확인하세요.");
        }
        return item(UP, "Redis PING 응답 정상", null, null);
    }

    private SiteHealthItemResponse checkSearch() {
        if ("postgres".equalsIgnoreCase(searchEngine) || "postgresql".equalsIgnoreCase(searchEngine)) {
            return item(DISABLED, "검색 엔진이 PostgreSQL로 구성되어 Elasticsearch를 쓰지 않습니다.",
                    "설치 옵션에서 검색 엔진을 PostgreSQL로 선택한 상태입니다.",
                    "Elasticsearch가 필요하면 CMS_SEARCH_ENGINE 설정을 바꾸고 재배포하세요.");
        }
        ElasticsearchClient client = elasticsearchClientProvider.getIfAvailable();
        if (client == null) {
            return item(DOWN, "Elasticsearch 클라이언트가 구성되지 않았습니다.",
                    "검색 엔진 설정은 elasticsearch인데 클라이언트 빈이 없습니다.",
                    "ELASTICSEARCH_* 접속 설정과 검색 엔진 구성을 확인하세요.");
        }
        try {
            HealthResponse response = client.cluster().health();
            String status = response.status().jsonValue();
            String detail = "클러스터 " + response.clusterName() + " 상태 " + status
                    + ", 노드 " + response.numberOfNodes() + "개";
            if ("red".equalsIgnoreCase(status)) {
                return item(DOWN, detail,
                        "일부 샤드가 할당되지 않아 검색이 실패할 수 있습니다.",
                        "Elasticsearch 노드 상태와 디스크 여유 공간을 확인하세요.");
            }
            if ("yellow".equalsIgnoreCase(status)) {
                return item(DEGRADED, detail,
                        "복제 샤드가 할당되지 않았습니다(단일 노드 구성에서는 흔합니다).",
                        "운영 환경이면 노드를 추가하거나 복제본 수를 조정하세요.");
            }
            return item(UP, detail, null, null);
        } catch (Exception e) {
            return item(DOWN, "Elasticsearch 클러스터 상태 조회가 실패했습니다.",
                    safeMessage(e),
                    "Elasticsearch 컨테이너/프로세스와 ELASTICSEARCH_* 설정을 확인하세요.");
        }
    }

    private SiteHealthItemResponse checkStorage() {
        String key = "healthcheck/" + UUID.randomUUID() + ".txt";
        byte[] payload = "sunset-cms-health".getBytes(StandardCharsets.UTF_8);
        try {
            objectStorage.putObject(key, payload, "text/plain");
            boolean exists = objectStorage.objectExists(key);
            if (!exists) {
                return item(DOWN, "스토리지 쓰기 후 객체를 찾을 수 없습니다.",
                        "스토리지 쓰기가 반영되지 않았습니다.",
                        "스토리지 종류(로컬/S3)와 버킷·권한 설정을 확인하세요.");
            }
            return item(UP, "스토리지 쓰기·조회·삭제 정상", null, null);
        } catch (RuntimeException e) {
            return item(DOWN, "스토리지 점검 객체 쓰기가 실패했습니다.",
                    safeMessage(e),
                    "스토리지 종류(로컬/S3), 버킷, 접근 키와 디스크 여유 공간을 확인하세요.");
        } finally {
            try {
                objectStorage.deleteObject(key);
            } catch (RuntimeException e) {
                log.warn("[SITE-HEALTH] 점검 객체 삭제 실패 key={}: {}", key, e.getMessage());
            }
        }
    }

    private SiteHealthItemResponse checkWorker() {
        SiteHealthWorkerInternalResponse row = siteHealthMapper.selectWorkerQueueProbe();
        long unprocessed = row == null || row.unprocessedCount() == null ? 0L : row.unprocessedCount();
        long waiting = row == null || row.oldestWaitingSeconds() == null ? 0L : row.oldestWaitingSeconds();
        String last = row == null || row.lastProcessedAt() == null
                ? "처리 이력 없음"
                : "마지막 처리 " + row.lastProcessedAt();
        String detail = "미처리 이벤트 " + unprocessed + "건, 가장 오래된 대기 "
                + waiting + "초, " + last;
        if (unprocessed > 0 && waiting >= WORKER_DOWN_SECONDS) {
            return item(DOWN, detail,
                    "worker가 1시간 넘게 후처리 큐를 비우지 못하고 있습니다.",
                    "worker 컨테이너/프로세스 상태와 로그를 확인하고 재시작하세요.");
        }
        if (unprocessed > 0 && waiting >= WORKER_DEGRADED_SECONDS) {
            return item(DEGRADED, detail,
                    "후처리 큐 대기가 10분을 넘었습니다. 발행 반영이 늦어질 수 있습니다.",
                    "worker 로그에서 반복 실패 이벤트가 있는지 확인하세요.");
        }
        return item(UP, detail, null, null);
    }

    private SiteHealthItemResponse checkHttp(String key, String baseUrl, String cause, String action) {
        String url = (baseUrl == null ? "" : baseUrl.replaceAll("/+$", "")) + "/actuator/health";
        try {
            HttpClient client = HttpClient.newBuilder().connectTimeout(HTTP_TIMEOUT).build();
            HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                    .timeout(HTTP_TIMEOUT)
                    .GET()
                    .build();
            HttpResponse<String> response =
                    client.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() == 200) {
                return item(UP, url + " 응답 200", null, null);
            }
            return item(DOWN, url + " 응답 " + response.statusCode(), cause, action);
        } catch (Exception e) {
            if (e instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            return item(DOWN, url + " 호출 실패", cause + " (" + safeMessage(e) + ")", action);
        }
    }


    private SiteHealthItemResponse checkLicense() {
        LicenseStatusResponse status = licenseService.status();
        String detail = status.message() == null || status.message().isBlank()
                ? "라이선스 상태 " + status.status()
                : status.message();
        if (status.customer() != null && !status.customer().isBlank()) {
            detail += " (고객 " + status.customer()
                    + (status.expiresAt() != null ? ", 만료 " + status.expiresAt() : "")
                    + ", 사용자 " + status.userCount()
                    + (status.maxUsers() != null ? "/" + status.maxUsers() : "")
                    + ")";
        }
        return switch (status.status()) {
            case "VALID" -> item(UP, detail, null, null);
            case "NOT_CONFIGURED" -> item(DISABLED, detail,
                    "라이선스 파일·공개키가 설정되지 않았습니다.",
                    "상용 운영이면 CMS_LICENSE_FILE과 CMS_LICENSE_PUBLIC_KEY를 설정하세요.");
            case "EXPIRED" -> item(DEGRADED, detail,
                    "라이선스가 만료됐습니다. 서비스는 계속 동작합니다.",
                    "라이선스를 갱신해 파일을 교체하세요.");
            default -> item(DEGRADED, detail,
                    "라이선스 검증에 실패했습니다. 서비스는 계속 동작합니다.",
                    "라이선스 파일 형식·서명과 공개키 설정을 확인하세요.");
        };
    }

    /** 실제 메일을 보내지 않고 발송 설정이 갖춰졌는지만 확인한다. */
    private SiteHealthItemResponse checkMail() {
        if (!mailProperties.isEnabled()) {
            return item(DISABLED, "메일 발송이 꺼져 있어 로그로만 남습니다.",
                    "cms.mail.enabled가 false입니다.",
                    "실제 발송이 필요하면 메일 설정을 켜고 SMTP 정보를 넣으세요.");
        }
        String from = mailProperties.getFrom() != null && !mailProperties.getFrom().isBlank()
                ? mailProperties.getFrom().trim()
                : (springMailUsername == null ? "" : springMailUsername.trim());
        boolean senderReady = javaMailSenderProvider.getIfAvailable() != null;
        if (!senderReady || from.isBlank()) {
            String missing = !senderReady && from.isBlank()
                    ? "SMTP 연결 정보와 발신 주소가 없습니다."
                    : (!senderReady ? "SMTP 연결 정보(spring.mail.host 등)가 없습니다."
                            : "발신 주소(cms.mail.from 또는 spring.mail.username)가 없습니다.");
            return item(DEGRADED, "메일 발송이 켜져 있지만 설정이 갖춰지지 않았습니다: " + missing,
                    "설정이 갖춰지지 않아 메일이 로그로만 남습니다.",
                    "SMTP 호스트·계정과 발신 주소를 설정한 뒤 다시 점검하세요.");
        }
        String host = springMailHost == null || springMailHost.isBlank()
                ? "SMTP" : "SMTP " + springMailHost.trim();
        return item(UP, host + " 발송 설정 정상, 발신 주소 " + from
                + " (설정 확인만 하며 실제 메일은 보내지 않습니다)", null, null);
    }

    private SiteHealthItemResponse item(String status, String detail, String cause, String action) {
        return new SiteHealthItemResponse(null, null, status, detail, cause, action, 0L);
    }

    private SiteHealthRunResponse toResponse(SiteHealthRunInternalResponse row) {
        return new SiteHealthRunResponse(
                row.id(), row.overallStatus(), row.checkedBy(), row.createdAt(),
                readItemsJson(row.itemsJson()));
    }

    private String writeItemsJson(List<SiteHealthItemResponse> items) {
        try {
            return objectMapper.writeValueAsString(items);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("점검 결과 직렬화에 실패했습니다.", e);
        }
    }

    private List<SiteHealthItemResponse> readItemsJson(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<List<SiteHealthItemResponse>>() {});
        } catch (JsonProcessingException e) {
            log.warn("[SITE-HEALTH] 점검 이력 해석 실패: {}", e.getMessage());
            return List.of();
        }
    }

    private static String safeMessage(Exception e) {
        String message = e.getMessage();
        if (message == null || message.isBlank()) {
            return e.getClass().getSimpleName();
        }
        return message.length() > 300 ? message.substring(0, 300) : message;
    }
}
