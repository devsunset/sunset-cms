package com.sunset.cms.author.site.geo.citation;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** 인용 CSV 파서 테스트: 따옴표, 헤더 순서, 행 단위 오류 수집. */
class CitationCsvParserTest {

    @Test
    void parsesQuotedCellsAndFlexibleHeaderOrder() {
        String csv = """
                queryText,engine,cited,contentId,citedUrl,checkedAt,note
                "제품 설치, 사용법 비교",CHATGPT,true,10,https://example.com/a,2026-12-20,메모
                제품 가격 안내,PERPLEXITY,false,,,,미인용
                """;
        var result = CitationCsvParser.parse(csv);
        assertThat(result.errors()).isEmpty();
        assertThat(result.rows()).hasSize(2);
        assertThat(result.rows().get(0).queryText()).isEqualTo("제품 설치, 사용법 비교");
        assertThat(result.rows().get(0).cited()).isTrue();
        assertThat(result.rows().get(0).contentId()).isEqualTo(10L);
        assertThat(result.rows().get(1).cited()).isFalse();
        assertThat(result.rows().get(1).contentId()).isNull();
    }

    @Test
    void collectsRowErrorsWithoutFailingWholeImport() {
        String csv = """
                engine,queryText,contentId,cited,citedUrl,checkedAt,note
                WRONG,질의,,true,,,
                CHATGPT,정상 질의,,예,,2026-12-20T09:00:00+09:00,
                GEMINI,질의2,abc,true,,,
                CLAUDE,질의3,,maybe,,,
                """;
        var result = CitationCsvParser.parse(csv);
        assertThat(result.rows()).hasSize(1);
        assertThat(result.rows().get(0).cited()).isTrue();
        assertThat(result.errors()).extracting(e -> e.line()).containsExactly(2, 4, 5);
    }

    @Test
    void missingRequiredHeaderFails() {
        var result = CitationCsvParser.parse("engine,queryText\nCHATGPT,질의\n");
        assertThat(result.rows()).isEmpty();
        assertThat(result.errors()).hasSize(1);
        assertThat(result.errors().get(0).message()).contains("cited");
    }

    @Test
    void emptyCsvFails() {
        var result = CitationCsvParser.parse("  ");
        assertThat(result.rows()).isEmpty();
        assertThat(result.errors()).hasSize(1);
    }
}
