package com.sunset.cms.author.system.health.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import co.elastic.clients.elasticsearch.ElasticsearchClient;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.author.system.health.dto.response.SiteHealthDatabaseInternalResponse;
import com.sunset.cms.author.system.health.dto.response.SiteHealthItemResponse;
import com.sunset.cms.author.system.health.dto.response.SiteHealthRunResponse;
import com.sunset.cms.author.system.health.dto.response.SiteHealthWorkerInternalResponse;
import com.sunset.cms.author.system.health.mapper.SiteHealthMapper;
import com.sunset.cms.author.system.license.dto.response.LicenseStatusResponse;
import com.sunset.cms.author.system.license.service.LicenseService;
import com.sunset.cms.common.mail.config.CmsMailProperties;
import com.sunset.cms.infra.security.UserPrincipal;
import com.sunset.cms.infra.storage.ObjectStorage;
import java.lang.reflect.Field;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.mail.javamail.JavaMailSender;

/** 상태 점검 항목 판정(정상·꺼짐·장애·큐 적체)과 이력 저장 검증. */
class SiteHealthServiceTest {

    private SiteHealthMapper mapper;
    private ObjectStorage storage;
    private SiteHealthService service;

    @SuppressWarnings("unchecked")
    @BeforeEach
    void setUp() throws Exception {
        mapper = mock(SiteHealthMapper.class);
        storage = mock(ObjectStorage.class);
        ObjectProvider<StringRedisTemplate> redisProvider = mock(ObjectProvider.class);
        ObjectProvider<ElasticsearchClient> esProvider = mock(ObjectProvider.class);
        when(redisProvider.getIfAvailable()).thenReturn(null);
        LicenseService licenseService = mock(LicenseService.class);
        when(licenseService.status()).thenReturn(new LicenseStatusResponse(
                "NOT_CONFIGURED", null, null, null, 1L, 2L, "라이선스가 설정되지 않았습니다."));
        ObjectProvider<JavaMailSender> mailSenderProvider = mock(ObjectProvider.class);
        when(mailSenderProvider.getIfAvailable()).thenReturn(null);
        service = new SiteHealthService(
                mapper, redisProvider, esProvider, storage, new ObjectMapper(),
                licenseService, new CmsMailProperties(), mailSenderProvider);
        setField("searchEngine", "postgres");
        setField("publishBaseUrl", "http://127.0.0.1:1");
        setField("authorBaseUrl", "http://127.0.0.1:1");
        when(mapper.selectDatabaseProbe())
                .thenReturn(new SiteHealthDatabaseInternalResponse(1, "cms", 3L));
        when(mapper.selectWorkerQueueProbe())
                .thenReturn(new SiteHealthWorkerInternalResponse(0L, 0L, LocalDateTime.now()));
        when(storage.objectExists(any())).thenReturn(true);
        when(mapper.insertRun(any())).thenReturn(11L);
    }

    private void setField(String name, String value) throws Exception {
        Field field = SiteHealthService.class.getDeclaredField(name);
        field.setAccessible(true);
        field.set(service, value);
    }

    private SiteHealthItemResponse item(SiteHealthRunResponse run, String key) {
        return run.items().stream().filter(i -> key.equals(i.key())).findFirst().orElseThrow();
    }

    @Test
    void runCheckReportsEachItemWithCauseAndAction() {
        SiteHealthRunResponse run = service.runCheck(
                new UserPrincipal("admin", "관리자", "최고관리자", "SUPER_ADMIN", false));

        assertThat(run.id()).isEqualTo(11L);
        assertThat(run.items()).hasSize(9);
        assertThat(item(run, "database").status()).isEqualTo("UP");
        assertThat(item(run, "redis").status()).isEqualTo("DISABLED");
        assertThat(item(run, "search").status()).isEqualTo("DISABLED");
        assertThat(item(run, "storage").status()).isEqualTo("UP");
        assertThat(item(run, "worker").status()).isEqualTo("UP");
        assertThat(item(run, "license").status()).isEqualTo("DISABLED");
        assertThat(item(run, "mail").status()).isEqualTo("DISABLED");
        assertThat(item(run, "publish").status()).isEqualTo("DOWN");
        assertThat(item(run, "publish").cause()).contains("공개 API");
        assertThat(item(run, "publish").action()).contains("CMS_HEALTH_PUBLISH_BASE_URL");
        assertThat(run.overallStatus()).isEqualTo("DOWN");
        verify(mapper).insertRun(any());
        verify(storage).deleteObject(any());
    }

    @Test
    void workerBacklogDegradesThenDowns() {
        when(mapper.selectWorkerQueueProbe())
                .thenReturn(new SiteHealthWorkerInternalResponse(4L, 900L, LocalDateTime.now()));
        SiteHealthRunResponse degraded = service.runCheck(null);
        assertThat(item(degraded, "worker").status()).isEqualTo("DEGRADED");
        assertThat(item(degraded, "worker").action()).contains("worker 로그");

        when(mapper.selectWorkerQueueProbe())
                .thenReturn(new SiteHealthWorkerInternalResponse(4L, 7200L, LocalDateTime.now()));
        SiteHealthRunResponse down = service.runCheck(null);
        assertThat(item(down, "worker").status()).isEqualTo("DOWN");
    }

    @Test
    void databaseFailureIsDownWithAction() {
        when(mapper.selectDatabaseProbe()).thenThrow(new RuntimeException("connection refused"));

        SiteHealthRunResponse run = service.runCheck(null);

        assertThat(item(run, "database").status()).isEqualTo("DOWN");
        assertThat(item(run, "database").cause()).contains("connection refused");
    }

    @Test
    void overallStatusRules() {
        List<SiteHealthItemResponse> upAndDisabled = List.of(
                new SiteHealthItemResponse("a", "A", "UP", "", null, null, 0),
                new SiteHealthItemResponse("b", "B", "DISABLED", "", null, null, 0));
        assertThat(SiteHealthService.overallStatus(upAndDisabled)).isEqualTo("UP");
        assertThat(SiteHealthService.overallStatus(List.of(
                new SiteHealthItemResponse("a", "A", "DEGRADED", "", null, null, 0))))
                .isEqualTo("DEGRADED");
    }
}
