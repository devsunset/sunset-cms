package com.sunset.cms.worker.processing.cdn;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.common.cdn.CdnPurgeClient;
import com.sunset.cms.common.cdn.CdnPurgePayloadSupport;
import com.sunset.cms.common.cdn.CdnPurgeResult;
import com.sunset.cms.common.security.SecretCipher;
import com.sunset.cms.worker.processing.cdn.dto.response.CdnTargetInternalResponse;
import com.sunset.cms.worker.processing.cdn.mapper.CdnPurgeMapper;
import com.sunset.cms.worker.processing.deploy.dto.response.ContentDeployInternalResponse;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** 발행 이벤트 CDN purge 발송(대상 없음·발송·이력) 검증. */
class CdnPurgeProcessorTest {

    private CdnPurgeMapper mapper;
    private CdnPurgeClient client;
    private CdnPurgeProcessor processor;

    @BeforeEach
    void setUp() {
        mapper = mock(CdnPurgeMapper.class);
        client = mock(CdnPurgeClient.class);
        processor = new CdnPurgeProcessor(
                mapper, client, new CdnPurgePayloadSupport(), new SecretCipher(""));
    }

    private static ContentDeployInternalResponse event() {
        return new ContentDeployInternalResponse(
                1L, "CONTENT", 42L, "CONTENT_PUBLISHED",
                Map.of("contentId", 42L, "slug", "news/hello"), false);
    }

    @Test
    void noEnabledTargetDoesNothing() {
        when(mapper.selectEnabledTargets()).thenReturn(List.of());
        processor.purgeForEvent(event());
        verify(client, never()).send(any(), any(), any(), any(), any(), org.mockito.ArgumentMatchers.anyInt(),
                org.mockito.ArgumentMatchers.anyInt());
        verify(mapper, never()).insertPurgeLog(any());
    }

    @Test
    void publishEventDispatchesAndLogs() {
        when(mapper.selectEnabledTargets()).thenReturn(List.of(new CdnTargetInternalResponse(
                1L, "운영 CDN", "https://hooks.your-company.kr/purge",
                "https://www.your-company.kr", null, 10, 3)));
        when(client.send(any(), any(), eq("CONTENT_PUBLISHED"), any(), any(), eq(10), eq(3)))
                .thenReturn(new CdnPurgeResult(true, 1, 200, null, 30L));
        processor.purgeForEvent(event());
        verify(mapper).insertPurgeLog(any());
    }

    @Test
    void dispatchFailureIsLoggedNotThrown() {
        when(mapper.selectEnabledTargets()).thenReturn(List.of(new CdnTargetInternalResponse(
                1L, "운영 CDN", "https://hooks.your-company.kr/purge", null, null, 10, 3)));
        when(client.send(any(), any(), any(), any(), any(), eq(10), eq(3)))
                .thenReturn(new CdnPurgeResult(false, 3, 503, "웹훅 수신기가 HTTP 503를 반환했습니다.", 900L));
        processor.purgeForEvent(event());
        verify(mapper).insertPurgeLog(any());
    }
}
