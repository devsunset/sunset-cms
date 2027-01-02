package com.sunset.cms.author.site.quality.service;

import com.sunset.cms.author.site.quality.dto.response.PublishedContentInternalResponse;
import com.sunset.cms.author.site.quality.dto.response.QualityCheckRunResponse;
import com.sunset.cms.author.site.quality.mapper.QualityCheckMapper;
import com.sunset.cms.author.site.quality.service.support.AccessibilityChecker;
import com.sunset.cms.author.site.quality.service.support.BlockLinkExtractor;
import com.sunset.cms.author.site.quality.service.support.ContentBlocks;
import com.sunset.cms.author.site.quality.service.support.ExternalLinkChecker;
import com.sunset.cms.author.site.quality.service.support.QualityIssue;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.function.Supplier;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

/**
 * QualityCheckService 클래스.
 *
 * 발행 콘텐츠 전체를 대상으로 링크 검사와 접근성 점검을 실행하고,
 * 결과를 실행 이력으로 남겨 화면에서 마지막 결과를 다시 볼 수 있게 한다.
 * 같은 종류 점검은 동시에 하나만 실행한다(RUNNING 행 기준, 다중 인스턴스에서도 동작).
 */
@Slf4j
@Service
public class QualityCheckService {

    public static final String LINK = "LINK";
    public static final String ACCESSIBILITY = "ACCESSIBILITY";

    private static final int KEEP_RUNS = 20;
    private static final int ISSUE_INSERT_CHUNK = 500;
    private static final Set<String> APP_ROUTES = Set.of("", "search", "sitemap", "contents");

    private final QualityCheckMapper qualityCheckMapper;
    private final ExternalLinkChecker externalLinkChecker;
    private final int maxExternalUrls;
    private final int externalConcurrency;
    private final int externalPerHostConcurrency;
    private final int externalOverallTimeoutSeconds;

    public QualityCheckService(
            QualityCheckMapper qualityCheckMapper,
            ExternalLinkChecker externalLinkChecker,
            @Value("${cms.quality-check.external.max-urls:500}") int maxExternalUrls,
            @Value("${cms.quality-check.external.concurrency:8}") int externalConcurrency,
            @Value("${cms.quality-check.external.per-host-concurrency:2}") int externalPerHostConcurrency,
            @Value("${cms.quality-check.external.overall-timeout-seconds:120}") int externalOverallTimeoutSeconds) {
        this.qualityCheckMapper = qualityCheckMapper;
        this.externalLinkChecker = externalLinkChecker;
        this.maxExternalUrls = Math.max(1, maxExternalUrls);
        this.externalConcurrency = Math.max(1, externalConcurrency);
        this.externalPerHostConcurrency = Math.max(1, externalPerHostConcurrency);
        this.externalOverallTimeoutSeconds = Math.max(10, externalOverallTimeoutSeconds);
    }

    public QualityCheckRunResponse runLinkCheck(boolean includeExternal, Authentication authentication) {
        return execute(LINK, includeExternal, authentication, () -> checkLinks(includeExternal));
    }

    public QualityCheckRunResponse runAccessibilityCheck(Authentication authentication) {
        return execute(ACCESSIBILITY, false, authentication, this::checkAccessibility);
    }

    /** 마지막 완료 실행 결과. 아직 실행한 적이 없으면 null. */
    public QualityCheckRunResponse latest(String checkType) {
        var run = qualityCheckMapper.selectLatestCompletedRun(checkType);
        if (run == null) {
            return null;
        }
        return QualityCheckRunResponse.from(run, qualityCheckMapper.selectIssuesByRunId(run.id()));
    }

    private record ContentIssue(PublishedContentInternalResponse content, String publicPath, QualityIssue issue) {}

    private record Outcome(int contentCount, int targetCount, int skippedCount, List<ContentIssue> issues) {}

    private QualityCheckRunResponse execute(
            String checkType, boolean includeExternal, Authentication authentication, Supplier<Outcome> work) {
        String userId = requireUserId(authentication);
        qualityCheckMapper.failStaleRunningRuns(checkType);
        if (qualityCheckMapper.countRunningRuns(checkType) > 0) {
            throw new BusinessException(ErrorCode.RESOURCE_CONFLICT, "같은 점검이 이미 실행 중입니다. 끝난 뒤 다시 실행하세요.");
        }
        Map<String, Object> idHolder = new HashMap<>();
        qualityCheckMapper.insertRun(checkType, includeExternal, userId, idHolder);
        long runId = ((Number) idHolder.get("id")).longValue();
        try {
            Outcome outcome = work.get();
            int errorCount = 0;
            int warningCount = 0;
            List<Map<String, Object>> rows = new ArrayList<>();
            for (ContentIssue contentIssue : outcome.issues()) {
                QualityIssue issue = contentIssue.issue();
                if (QualityIssue.ERROR.equals(issue.severity())) {
                    errorCount++;
                } else {
                    warningCount++;
                }
                rows.add(issueRow(contentIssue));
            }
            for (int from = 0; from < rows.size(); from += ISSUE_INSERT_CHUNK) {
                qualityCheckMapper.insertIssues(
                        runId, rows.subList(from, Math.min(rows.size(), from + ISSUE_INSERT_CHUNK)));
            }
            qualityCheckMapper.completeRun(
                    runId,
                    outcome.contentCount(),
                    outcome.targetCount(),
                    outcome.issues().size(),
                    errorCount,
                    warningCount,
                    outcome.skippedCount());
            qualityCheckMapper.deleteOldRuns(checkType, KEEP_RUNS);
        } catch (RuntimeException e) {
            log.warn("[QUALITY-CHECK] run {} ({}) failed: {}", runId, checkType, e.getMessage(), e);
            try {
                qualityCheckMapper.failRun(runId);
            } catch (RuntimeException failError) {
                log.warn("[QUALITY-CHECK] failRun {} also failed: {}", runId, failError.getMessage());
            }
            if (e instanceof BusinessException business) {
                throw business;
            }
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "점검 실행 중 오류가 발생했습니다. 잠시 뒤 다시 실행하세요.");
        }
        var run = qualityCheckMapper.selectLatestCompletedRun(checkType);
        return QualityCheckRunResponse.from(run, qualityCheckMapper.selectIssuesByRunId(run.id()));
    }

    private Map<String, Object> issueRow(ContentIssue contentIssue) {
        QualityIssue issue = contentIssue.issue();
        Map<String, Object> row = new HashMap<>();
        row.put("contentId", contentIssue.content().id());
        row.put("contentTitle", truncate(contentIssue.content().title(), 255));
        row.put("publicPath", truncate(contentIssue.publicPath(), 1024));
        row.put("blockId", truncate(issue.blockId(), 100));
        row.put("blockType", truncate(issue.blockType(), 50));
        row.put("ruleCode", issue.ruleCode());
        row.put("severity", issue.severity());
        row.put("target", issue.target());
        row.put("detail", issue.detail());
        row.put("guidance", issue.guidance());
        row.put("httpStatus", issue.httpStatus());
        return row;
    }

    // ------------------------------------------------------------------
    // 접근성 점검
    // ------------------------------------------------------------------

    private Outcome checkAccessibility() {
        List<PublishedContentInternalResponse> contents = qualityCheckMapper.selectPublishedContents();
        List<ContentIssue> issues = new ArrayList<>();
        int blockCount = 0;
        for (PublishedContentInternalResponse content : contents) {
            List<ContentBlocks.Block> blocks = ContentBlocks.parse(content.metadataJson());
            blockCount += blocks.size();
            String publicPath = publicPath(content);
            for (QualityIssue issue : AccessibilityChecker.check(blocks)) {
                issues.add(new ContentIssue(content, publicPath, issue));
            }
        }
        return new Outcome(contents.size(), blockCount, 0, issues);
    }

    // ------------------------------------------------------------------
    // 링크 검사
    // ------------------------------------------------------------------

    private Outcome checkLinks(boolean includeExternal) {
        List<PublishedContentInternalResponse> contents = qualityCheckMapper.selectPublishedContents();
        Set<String> validPaths = validInternalPaths(contents);
        Map<PublishedContentInternalResponse, List<BlockLinkExtractor.LinkTarget>> targetsByContent =
                new LinkedHashMap<>();
        for (PublishedContentInternalResponse content : contents) {
            targetsByContent.put(
                    content, BlockLinkExtractor.extract(ContentBlocks.parse(content.metadataJson())));
        }
        Set<Long> existingAssetIds = existingAssetIds(targetsByContent);
        Set<String> existingAssetUuids = existingAssetUuids(targetsByContent);

        List<ContentIssue> issues = new ArrayList<>();
        Map<String, List<ContentIssue>> externalPending = new LinkedHashMap<>();
        int targetCount = 0;
        int skippedCount = 0;

        for (Map.Entry<PublishedContentInternalResponse, List<BlockLinkExtractor.LinkTarget>> entry
                : targetsByContent.entrySet()) {
            PublishedContentInternalResponse content = entry.getKey();
            String publicPath = publicPath(content);
            for (BlockLinkExtractor.LinkTarget target : entry.getValue()) {
                QualityIssue issue = classifyLocal(target, validPaths, existingAssetIds, existingAssetUuids);
                if (issue != null) {
                    targetCount++;
                    if (!"LINK_OK".equals(issue.ruleCode())) {
                        issues.add(new ContentIssue(content, publicPath, issue));
                    }
                    continue;
                }
                String url = target.url().trim();
                if (isExternalUrl(url)) {
                    if (!includeExternal) {
                        skippedCount++;
                        continue;
                    }
                    externalPending
                            .computeIfAbsent(url, key -> new ArrayList<>())
                            .add(new ContentIssue(content, publicPath,
                                    QualityIssue.warning(target.blockId(), target.blockType(),
                                            "LINK_EXTERNAL_PENDING", url, "", "")));
                }
            }
        }

        if (includeExternal && !externalPending.isEmpty()) {
            List<String> urls = new ArrayList<>(externalPending.keySet());
            List<String> toCheck = urls.subList(0, Math.min(urls.size(), maxExternalUrls));
            for (String url : urls.subList(toCheck.size(), urls.size())) {
                skippedCount += externalPending.get(url).size();
            }
            Map<String, ExternalLinkChecker.Result> results = checkExternalUrls(toCheck);
            for (String url : toCheck) {
                ExternalLinkChecker.Result result = results.get(url);
                for (ContentIssue pending : externalPending.get(url)) {
                    targetCount++;
                    QualityIssue issue = externalIssue(pending.issue(), url, result);
                    if (issue != null) {
                        issues.add(new ContentIssue(pending.content(), pending.publicPath(), issue));
                    }
                }
            }
        }
        return new Outcome(contents.size(), targetCount, skippedCount, issues);
    }

    /**
     * 외부 호출 없이 판정할 수 있는 대상이면 문제(없으면 null이되 로컬 판정 완료 표시가 필요)를 반환한다.
     * 반환값이 null이고 외부 주소면 호출 단계로 넘어간다. 로컬 정상은 빈 detail의 표식으로 구분한다.
     */
    private QualityIssue classifyLocal(
            BlockLinkExtractor.LinkTarget target,
            Set<String> validPaths,
            Set<Long> existingAssetIds,
            Set<String> existingAssetUuids) {
        if ("ASSET".equals(target.kind())) {
            boolean exists = (target.assetId() != null && existingAssetIds.contains(target.assetId()))
                    || (target.assetUuid() != null && existingAssetUuids.contains(target.assetUuid()));
            if (exists) {
                return QualityIssue.warning(target.blockId(), target.blockType(), "LINK_OK", null, "", "");
            }
            return QualityIssue.error(target.blockId(), target.blockType(), "LINK_ASSET_MISSING",
                    target.label(),
                    target.label() + " 자산이 삭제됐거나 존재하지 않아 공개 화면에서 이미지가 보이지 않습니다.",
                    "이미지 블록에서 자산을 다시 선택하세요.");
        }
        String url = target.url().trim();
        String lower = url.toLowerCase(Locale.ROOT);
        if (url.startsWith("#")) {
            return QualityIssue.warning(target.blockId(), target.blockType(), "LINK_OK", null, "", "");
        }
        if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("vbscript:")) {
            return QualityIssue.error(target.blockId(), target.blockType(), "LINK_UNSAFE_SCHEME", url,
                    "허용되지 않는 주소 형식이라 공개 화면에서 링크로 동작하지 않습니다.",
                    "내부 경로는 / 로 시작하게, 외부 주소는 https:// 로 시작하게 바꾸세요.");
        }
        if (lower.startsWith("mailto:")) {
            String address = url.substring("mailto:".length()).split("\\?")[0];
            if (!address.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) {
                return QualityIssue.warning(target.blockId(), target.blockType(), "LINK_MAILTO_INVALID", url,
                        "메일 주소 형식이 올바르지 않습니다.",
                        "mailto: 뒤에 올바른 메일 주소를 적으세요.");
            }
            return QualityIssue.warning(target.blockId(), target.blockType(), "LINK_OK", null, "", "");
        }
        if (lower.startsWith("tel:")) {
            String number = url.substring("tel:".length()).replaceAll("[\\s-]", "");
            if (!number.matches("^\\+?\\d{7,15}$")) {
                return QualityIssue.warning(target.blockId(), target.blockType(), "LINK_TEL_INVALID", url,
                        "전화번호 형식이 올바르지 않습니다.",
                        "tel: 뒤에 숫자만으로 된 전화번호를 적으세요. 예: tel:0212345678");
            }
            return QualityIssue.warning(target.blockId(), target.blockType(), "LINK_OK", null, "", "");
        }
        if (url.startsWith("//")) {
            return QualityIssue.error(target.blockId(), target.blockType(), "LINK_INVALID_FORMAT", url,
                    "// 로 시작하는 주소는 공개 화면에서 링크로 표시되지 않습니다.",
                    "https:// 를 붙인 전체 주소로 바꾸세요.");
        }
        if (isExternalUrl(url)) {
            return null;
        }
        if (!url.startsWith("/")) {
            return QualityIssue.error(target.blockId(), target.blockType(), "LINK_RELATIVE_PATH", url,
                    "상대 경로라 공개 화면에서 어디로 연결될지 알 수 없습니다.",
                    "내부 경로는 / 로 시작하게 적으세요. 예: /menu3/guide");
        }
        return checkInternalPath(target, url, validPaths, existingAssetUuids);
    }

    private QualityIssue checkInternalPath(
            BlockLinkExtractor.LinkTarget target,
            String url,
            Set<String> validPaths,
            Set<String> existingAssetUuids) {
        String path = normalizeInternalPath(url);
        if (path.startsWith("assets/")) {
            String[] segments = path.split("/");
            String uuid = segments.length > 1 ? segments[1] : "";
            if (!uuid.isEmpty() && existingAssetUuids.contains(uuid)) {
                return QualityIssue.warning(target.blockId(), target.blockType(), "LINK_OK", null, "", "");
            }
            return QualityIssue.error(target.blockId(), target.blockType(), "LINK_ASSET_MISSING", url,
                    "연결된 자산 파일이 삭제됐거나 존재하지 않습니다.",
                    "자산 관리에서 파일을 다시 등록하고 링크를 교체하세요.");
        }
        if (validPaths.contains(path)) {
            return QualityIssue.warning(target.blockId(), target.blockType(), "LINK_OK", null, "", "");
        }
        String lastSegment = path.substring(path.lastIndexOf('/') + 1);
        if (lastSegment.contains(".")) {
            return QualityIssue.warning(target.blockId(), target.blockType(), "LINK_INTERNAL_FILE_UNVERIFIED", url,
                    "내부 파일 경로라 존재 여부를 자동으로 확인하지 못했습니다.",
                    "공개 화면에서 직접 열어 파일이 열리는지 확인하세요. 자산 파일이면 자산 관리에 등록해 연결하는 편이 안전합니다.");
        }
        String suggestion = closestPath(path, validPaths);
        return QualityIssue.error(target.blockId(), target.blockType(), "LINK_BROKEN_INTERNAL", url,
                "연결되는 공개 페이지가 없습니다(잘못된 내부 경로).",
                suggestion == null
                        ? "주소를 확인해 존재하는 공개 경로로 바꾸세요."
                        : "혹시 /" + suggestion + " 경로인가요? 주소를 확인해 바꾸세요.");
    }

    private QualityIssue externalIssue(QualityIssue pending, String url, ExternalLinkChecker.Result result) {
        if (result == null || ExternalLinkChecker.OK.equals(result.outcome())) {
            return null;
        }
        boolean broken = ExternalLinkChecker.BROKEN.equals(result.outcome());
        String ruleCode = broken ? "LINK_BROKEN_EXTERNAL"
                : ExternalLinkChecker.BLOCKED.equals(result.outcome()) ? "LINK_EXTERNAL_BLOCKED"
                : "LINK_EXTERNAL_WARNING";
        String guidance = broken
                ? "주소가 바뀌었거나 페이지가 사라졌습니다. 새 주소로 바꾸거나 링크를 삭제하세요."
                : "공개 화면에서 직접 열어 확인한 뒤, 필요하면 주소를 바꾸세요.";
        QualityIssue issue = broken
                ? QualityIssue.error(pending.blockId(), pending.blockType(), ruleCode, url, result.detail(), guidance)
                : QualityIssue.warning(pending.blockId(), pending.blockType(), ruleCode, url, result.detail(), guidance);
        return issue.withHttpStatus(result.httpStatus());
    }

    /** 동시성 제한(전체·호스트별)과 전체 시간 상한을 두고 외부 주소를 확인한다. */
    private Map<String, ExternalLinkChecker.Result> checkExternalUrls(List<String> urls) {
        Map<String, ExternalLinkChecker.Result> results = new ConcurrentHashMap<>();
        Map<String, Semaphore> hostSemaphores = new ConcurrentHashMap<>();
        ExecutorService executor = Executors.newFixedThreadPool(externalConcurrency);
        try {
            Map<String, Future<?>> futures = new LinkedHashMap<>();
            for (String url : urls) {
                futures.put(url, executor.submit(() -> {
                    Semaphore semaphore = hostSemaphores.computeIfAbsent(
                            hostOf(url), key -> new Semaphore(externalPerHostConcurrency));
                    boolean acquired = false;
                    try {
                        semaphore.acquire();
                        acquired = true;
                        results.put(url, externalLinkChecker.check(url));
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                        results.put(url, new ExternalLinkChecker.Result(
                                ExternalLinkChecker.WARNING, null, "검사 시간 상한을 넘어 확인하지 못했습니다."));
                    } finally {
                        if (acquired) {
                            semaphore.release();
                        }
                    }
                }));
            }
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(externalOverallTimeoutSeconds);
            for (Map.Entry<String, Future<?>> entry : futures.entrySet()) {
                long remainingMillis = TimeUnit.NANOSECONDS.toMillis(deadline - System.nanoTime());
                try {
                    entry.getValue().get(Math.max(0, remainingMillis), TimeUnit.MILLISECONDS);
                } catch (TimeoutException e) {
                    entry.getValue().cancel(true);
                    results.putIfAbsent(entry.getKey(), new ExternalLinkChecker.Result(
                            ExternalLinkChecker.WARNING, null, "검사 시간 상한을 넘어 확인하지 못했습니다."));
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    results.putIfAbsent(entry.getKey(), new ExternalLinkChecker.Result(
                            ExternalLinkChecker.WARNING, null, "검사가 중단되어 확인하지 못했습니다."));
                } catch (Exception e) {
                    results.putIfAbsent(entry.getKey(), new ExternalLinkChecker.Result(
                            ExternalLinkChecker.WARNING, null, "검사 중 오류로 확인하지 못했습니다."));
                }
            }
        } finally {
            executor.shutdownNow();
        }
        return results;
    }

    // ------------------------------------------------------------------
    // 경로·자산 보조
    // ------------------------------------------------------------------

    private Set<String> validInternalPaths(List<PublishedContentInternalResponse> contents) {
        Set<String> valid = new HashSet<>(APP_ROUTES);
        for (String nodePath : qualityCheckMapper.selectSiteNodePaths()) {
            valid.add(normalizeInternalPath("/" + (nodePath == null ? "" : nodePath)));
        }
        for (PublishedContentInternalResponse content : contents) {
            String path = publicPath(content);
            if (path != null) {
                valid.add(normalizeInternalPath(path));
            }
            if (content.slug() != null && !content.slug().isBlank()) {
                valid.add("contents/" + normalizeInternalPath("/" + content.slug().trim()));
            }
        }
        return valid;
    }

    /** 콘텐츠 공개 경로. 슬러그가 없으면 null(공개 주소 없음). */
    static String publicPath(PublishedContentInternalResponse content) {
        if (content.slug() == null || content.slug().isBlank()) {
            return null;
        }
        String slug = content.slug().trim().replaceAll("^/+", "");
        String nodePath = content.siteNodePath() == null ? "" : content.siteNodePath().trim().replaceAll("^/+|/+$", "");
        return nodePath.isEmpty() ? "/" + slug : "/" + nodePath + "/" + slug;
    }

    /** 선행 슬래시 제거, 쿼리·프래그먼트 제거, .html 접미사와 끝 슬래시 정리. */
    static String normalizeInternalPath(String url) {
        String path = url.trim();
        int query = path.indexOf('?');
        if (query >= 0) {
            path = path.substring(0, query);
        }
        int fragment = path.indexOf('#');
        if (fragment >= 0) {
            path = path.substring(0, fragment);
        }
        try {
            path = URLDecoder.decode(path, StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            // 잘못 인코딩된 경로는 원문 그대로 비교한다(어차피 유효 경로와 맞지 않는다).
        }
        path = path.replaceAll("^/+", "").replaceAll("/+$", "");
        if (path.toLowerCase(Locale.ROOT).endsWith(".html")) {
            path = path.substring(0, path.length() - ".html".length());
        }
        return path;
    }

    private Set<Long> existingAssetIds(
            Map<PublishedContentInternalResponse, List<BlockLinkExtractor.LinkTarget>> targetsByContent) {
        Set<Long> ids = new HashSet<>();
        for (List<BlockLinkExtractor.LinkTarget> targets : targetsByContent.values()) {
            for (BlockLinkExtractor.LinkTarget target : targets) {
                if (target.assetId() != null) {
                    ids.add(target.assetId());
                }
            }
        }
        if (ids.isEmpty()) {
            return Set.of();
        }
        return new HashSet<>(qualityCheckMapper.selectExistingAssetIds(new ArrayList<>(ids)));
    }

    private Set<String> existingAssetUuids(
            Map<PublishedContentInternalResponse, List<BlockLinkExtractor.LinkTarget>> targetsByContent) {
        Set<String> uuids = new HashSet<>();
        for (List<BlockLinkExtractor.LinkTarget> targets : targetsByContent.values()) {
            for (BlockLinkExtractor.LinkTarget target : targets) {
                if (target.assetUuid() != null) {
                    uuids.add(target.assetUuid());
                }
                String url = target.url() == null ? "" : target.url().trim();
                String path = url.startsWith("/") ? normalizeInternalPath(url) : "";
                if (path.startsWith("assets/")) {
                    String[] segments = path.split("/");
                    if (segments.length > 1 && !segments[1].isEmpty()) {
                        uuids.add(segments[1]);
                    }
                }
            }
        }
        if (uuids.isEmpty()) {
            return Set.of();
        }
        Set<String> existing = new HashSet<>();
        for (String fileKey : qualityCheckMapper.selectAssetFileKeysByUuids(new ArrayList<>(uuids))) {
            for (String uuid : uuids) {
                if (fileKey != null && fileKey.contains("/" + uuid + "/")) {
                    existing.add(uuid);
                }
            }
        }
        return existing;
    }

    private static boolean isExternalUrl(String url) {
        String lower = url.toLowerCase(Locale.ROOT);
        return lower.startsWith("http://") || lower.startsWith("https://");
    }

    private static String hostOf(String url) {
        try {
            String host = URI.create(url).getHost();
            return host == null ? url : host.toLowerCase(Locale.ROOT);
        } catch (IllegalArgumentException e) {
            return url;
        }
    }

    /** 오타로 보이는 내부 경로에 가장 가까운 유효 경로를 제안한다(편집 거리 3 이내). */
    private static String closestPath(String path, Set<String> validPaths) {
        String best = null;
        int bestDistance = 4;
        for (String candidate : validPaths) {
            if (candidate.isEmpty() || Math.abs(candidate.length() - path.length()) >= bestDistance) {
                continue;
            }
            int distance = editDistance(path, candidate);
            if (distance < bestDistance) {
                bestDistance = distance;
                best = candidate;
            }
        }
        return best;
    }

    private static int editDistance(String a, String b) {
        int[] previous = new int[b.length() + 1];
        for (int j = 0; j <= b.length(); j++) {
            previous[j] = j;
        }
        for (int i = 1; i <= a.length(); i++) {
            int[] current = new int[b.length() + 1];
            current[0] = i;
            for (int j = 1; j <= b.length(); j++) {
                int cost = a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1;
                current[j] = Math.min(Math.min(current[j - 1] + 1, previous[j] + 1), previous[j - 1] + cost);
            }
            previous = current;
        }
        return previous[b.length()];
    }

    private static String truncate(String value, int max) {
        if (value == null) {
            return null;
        }
        return value.length() <= max ? value : value.substring(0, max);
    }

    private static String requireUserId(Authentication authentication) {
        UserPrincipal principal =
                AuthUtil.requirePrincipal(authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
        return principal.userId();
    }
}
