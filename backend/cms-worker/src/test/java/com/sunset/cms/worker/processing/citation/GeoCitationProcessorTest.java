package com.sunset.cms.worker.processing.citation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.worker.processing.citation.mapper.GeoCitationWorkerMapper;
import com.sunset.cms.worker.processing.citation.dto.response.ActiveQueryInternalResponse;
import com.sunset.cms.worker.processing.citation.provider.GeoCitationCheckProvider;
import java.time.OffsetDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * 인용 추적 잡 골격 테스트: 제공자 미설정 시 기록 없이 건너뛰고,
 * 자동 확인 가능 제공자가 있으면 결과를 적재한다.
 */
class GeoCitationProcessorTest {

    private final GeoCitationWorkerMapper mapper = mock(GeoCitationWorkerMapper.class);
    private final GeoCitationCheckProvider provider = mock(GeoCitationCheckProvider.class);
    private final GeoCitationProcessor processor = new GeoCitationProcessor(mapper, provider);

    @Test
    void manualModeWritesNoRecords() {
        when(mapper.selectActiveQueries()).thenReturn(List.of(
                new ActiveQueryInternalResponse(1L, "CHATGPT", "제품 설치 방법", 10L),
                new ActiveQueryInternalResponse(2L, "GEMINI", "제품 가격 안내", null)));
        when(provider.isConfigured(any())).thenReturn(false);
        when(provider.supportsAutoCheck(any())).thenReturn(false);

        var summary = processor.processActiveQueries();
        assertThat(summary.activeQueries()).isEqualTo(2);
        assertThat(summary.recorded()).isZero();
        assertThat(summary.skipped()).isEqualTo(2);
        verify(mapper, never()).insertCitationRecord(
                any(), any(), any(), any(), anyBoolean(), any(), any(), any());
        verify(provider, never()).check(any(), any(), any());
    }

    @Test
    void autoCheckProviderRecordsResult() {
        when(mapper.selectActiveQueries()).thenReturn(List.of(
                new ActiveQueryInternalResponse(1L, "CHATGPT", "제품 설치 방법", 10L)));
        when(provider.isConfigured("CHATGPT")).thenReturn(true);
        when(provider.supportsAutoCheck("CHATGPT")).thenReturn(true);
        when(provider.check("CHATGPT", "제품 설치 방법", 10L)).thenReturn(
                new GeoCitationCheckProvider.CitationCheckResult(
                        true, "https://example.com/a", OffsetDateTime.now(), null));

        var summary = processor.processActiveQueries();
        assertThat(summary.recorded()).isEqualTo(1);
        verify(mapper).insertCitationRecord(
                org.mockito.ArgumentMatchers.eq(1L),
                org.mockito.ArgumentMatchers.eq("CHATGPT"),
                org.mockito.ArgumentMatchers.eq("제품 설치 방법"),
                org.mockito.ArgumentMatchers.eq(10L),
                org.mockito.ArgumentMatchers.eq(true),
                org.mockito.ArgumentMatchers.eq("https://example.com/a"),
                any(), any());
    }

    @Test
    void emptyQueriesIsNoOp() {
        when(mapper.selectActiveQueries()).thenReturn(List.of());
        var summary = processor.processActiveQueries();
        assertThat(summary.activeQueries()).isZero();
        verify(mapper, never()).insertCitationRecord(
                any(), any(), any(), any(), anyBoolean(), any(), any(), any());
    }
}
