package com.sunset.cms.author.site.cdn.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.site.cdn.dto.request.CdnPurgeRequest;
import com.sunset.cms.author.site.cdn.dto.request.CdnTargetUpsertRequest;
import com.sunset.cms.author.site.cdn.dto.response.CdnPurgeLogResponse;
import com.sunset.cms.author.site.cdn.dto.response.CdnTargetInternalResponse;
import com.sunset.cms.author.site.cdn.mapper.CdnMapper;
import com.sunset.cms.common.cdn.CdnPurgeClient;
import com.sunset.cms.common.cdn.CdnPurgePayloadSupport;
import com.sunset.cms.common.cdn.CdnPurgeResult;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.security.SecretCipher;
import java.util.Base64;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** CDN 대상 검증, 수동 purge 발송과 이력 기록 검증. */
class CdnPurgeServiceTest {

    private CdnMapper cdnMapper;
    private CdnPurgeClient purgeClient;
    private CdnPurgeService service;

    @BeforeEach
    void setUp() {
        cdnMapper = mock(CdnMapper.class);
        purgeClient = mock(CdnPurgeClient.class);
        byte[] key = new byte[32];
        java.util.Arrays.fill(key, (byte) 3);
        service = new CdnPurgeService(
                cdnMapper, purgeClient, new CdnPurgePayloadSupport(),
                new SecretCipher(Base64.getEncoder().encodeToString(key)));
    }

    private static CdnTargetInternalResponse target(boolean enabled) {
        return new CdnTargetInternalResponse(
                1L, "운영 CDN", "CLOUDFLARE", "https://hooks.your-company.kr/purge",
                "https://www.your-company.kr", null, enabled, 10, 3, "admin", null, null);
    }

    @Test
    void manualPurgeDispatchesToEnabledTargetsAndLogs() {
        when(cdnMapper.selectTargets()).thenReturn(List.of(target(true), target(false)));
        when(purgeClient.send(any(), any(), eq("MANUAL_PURGE"), any(), any(), eq(10), eq(3)))
                .thenReturn(new CdnPurgeResult(true, 1, 200, null, 42L));
        List<CdnPurgeLogResponse> results =
                service.purgeManually(new CdnPurgeRequest(List.of("/news/hello"), null), null);
        assertThat(results).hasSize(1);
        assertThat(results.get(0).success()).isTrue();
        assertThat(results.get(0).urls()).containsExactly("https://www.your-company.kr/news/hello");
        verify(cdnMapper).insertPurgeLog(any());
    }

    @Test
    void manualPurgeWithoutEnabledTargetFails() {
        when(cdnMapper.selectTargets()).thenReturn(List.of(target(false)));
        assertThatThrownBy(() -> service.purgeManually(new CdnPurgeRequest(List.of("/"), null), null))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("활성화된 CDN 대상이 없습니다");
    }

    @Test
    void createTargetValidatesProviderAndUrl() {
        CdnTargetUpsertRequest badProvider = new CdnTargetUpsertRequest(
                "대상", "UNKNOWN", "https://hooks.your-company.kr/purge", "", "", false, true, 10, 3);
        assertThatThrownBy(() -> service.createTarget(badProvider, null))
                .isInstanceOf(BusinessException.class);
        CdnTargetUpsertRequest badUrl = new CdnTargetUpsertRequest(
                "대상", "GENERIC", "ftp://hooks.your-company.kr/purge", "", "", false, true, 10, 3);
        assertThatThrownBy(() -> service.createTarget(badUrl, null))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("웹훅 URL");
    }
}
