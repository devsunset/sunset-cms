package com.sunset.cms.author.geo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import com.sunset.cms.author.geo.GeoTestFixtures;
import com.sunset.cms.author.geo.mapper.GeoMapper;
import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** 금융 배포 게이트(WARN/BLOCK)와 배포 검사 판정 테스트. */
class GeoPublishReadinessTest {

    private GeoPublishReadinessService service(String mode) {
        return new GeoPublishReadinessService(mock(GeoMapper.class), mode);
    }

    @Test
    void fullMetadataHasNoFinancialIssues() {
        var snapshot = GeoTestFixtures.snapshot(GeoTestFixtures.fullMetadata());
        assertThat(service("BLOCK").financialIssues(snapshot, GeoTestFixtures.NOW)).isEmpty();
    }

    @Test
    void missingFinancialFieldsWarnInWarnModeAndErrorInBlockMode() {
        var snapshot = GeoTestFixtures.snapshot(Map.of());

        var warnIssues = service("WARN").financialIssues(snapshot, GeoTestFixtures.NOW);
        assertThat(warnIssues).extracting(i -> i.code()).contains(
                "MISSING_SOURCE", "MISSING_SOURCE_URL", "MISSING_AS_OF_DATE", "MISSING_DISCLAIMER");
        assertThat(warnIssues).allSatisfy(i -> assertThat(i.severity()).isEqualTo("WARN"));

        var blockIssues = service("BLOCK").financialIssues(snapshot, GeoTestFixtures.NOW);
        assertThat(blockIssues).allSatisfy(i -> assertThat(i.severity()).isEqualTo("ERROR"));
    }

    @Test
    void notApplicableSkipsFinancialRules() {
        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("page", Map.of("financial", Map.of("applicable", false)));
        var snapshot = GeoTestFixtures.snapshot(metadata);
        assertThat(service("BLOCK").financialIssues(snapshot, GeoTestFixtures.NOW)).isEmpty();
    }

    @Test
    void futureAsOfDateIsIssue() {
        Map<String, Object> metadata = GeoTestFixtures.fullMetadata();
        Map<String, Object> page = new LinkedHashMap<>((Map<String, Object>) metadata.get("page"));
        page.put("financial", Map.of(
                "source", "한국은행", "sourceUrl", "https://www.bok.or.kr",
                "asOfDate", "2027-01-01",
                "disclaimer", "본 콘텐츠는 투자 권유가 아니며 책임은 투자자 본인에게 있습니다.",
                "reviewStatus", "APPROVED"));
        metadata.put("page", page);
        var issues = service("WARN").financialIssues(
                GeoTestFixtures.snapshot(metadata), GeoTestFixtures.NOW);
        assertThat(issues).extracting(i -> i.code()).containsExactly("FUTURE_AS_OF_DATE");
    }

    @Test
    void invalidModeFallsBackToWarn() {
        assertThat(service("block").mode()).isEqualTo("BLOCK");
        assertThat(service("").mode()).isEqualTo("WARN");
        assertThat(service("UNKNOWN").mode()).isEqualTo("WARN");
    }
}
