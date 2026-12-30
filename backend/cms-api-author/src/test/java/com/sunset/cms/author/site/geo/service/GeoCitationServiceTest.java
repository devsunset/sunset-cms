package com.sunset.cms.author.site.geo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.site.geo.dto.response.CitationDayStatInternalResponse;
import com.sunset.cms.author.site.geo.dto.response.CitationEngineStatInternalResponse;
import com.sunset.cms.author.site.geo.mapper.GeoMapper;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import org.junit.jupiter.api.Test;

/** 인용 대시보드 집계(빈 엔진·날짜 0 채움)와 CSV 부분 성공 테스트. */
class GeoCitationServiceTest {

    private final GeoMapper geoMapper = mock(GeoMapper.class);
    private final GeoCitationService service = new GeoCitationService(geoMapper);

    @Test
    void dashboardFillsEmptyEnginesAndDays() {
        String today = LocalDate.now(ZoneId.of("Asia/Seoul")).toString();
        when(geoMapper.selectCitationStatsByEngine(any()))
                .thenReturn(List.of(new CitationEngineStatInternalResponse("CHATGPT", 4L, 1L)));
        when(geoMapper.selectCitationStatsByDay(any()))
                .thenReturn(List.of(new CitationDayStatInternalResponse(today, 4L, 1L)));

        var dashboard = service.dashboard(7);
        assertThat(dashboard.totalChecks()).isEqualTo(4);
        assertThat(dashboard.totalCitations()).isEqualTo(1);
        assertThat(dashboard.citationRate()).isEqualTo(0.25);
        assertThat(dashboard.byEngine()).hasSize(5);
        assertThat(dashboard.byEngine().get(0).engine()).isEqualTo("CHATGPT");
        assertThat(dashboard.byEngine().get(1).checks()).isZero();
        assertThat(dashboard.byDay()).hasSize(7);
        assertThat(dashboard.byDay().get(6).date()).isEqualTo(today);
        assertThat(dashboard.byDay().get(0).checks()).isZero();
    }

    @Test
    void importCsvPartialSuccessAndMissingContent() {
        when(geoMapper.countContent(999L)).thenReturn(0L);
        String csv = """
                engine,queryText,contentId,cited,citedUrl,checkedAt,note
                CHATGPT,정상 질의,,true,,,
                GEMINI,없는 콘텐츠,999,true,,,
                WRONG,잘못된 엔진,,true,,,
                """;
        var result = service.importCsv(csv, "editor1");
        assertThat(result.imported()).isEqualTo(1);
        assertThat(result.failed()).isEqualTo(2);
        assertThat(result.errors()).extracting(e -> e.line()).containsExactly(3, 4);
        verify(geoMapper, times(1)).insertCitationRecord(
                any(), any(), any(), any(), org.mockito.ArgumentMatchers.anyBoolean(),
                any(), any(), any(), any(), any(), any());
    }
}
