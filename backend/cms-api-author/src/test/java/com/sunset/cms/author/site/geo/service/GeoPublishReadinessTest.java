package com.sunset.cms.author.site.geo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.site.geo.GeoTestFixtures;
import com.sunset.cms.author.site.geo.mapper.GeoMapper;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** 배포 준비 상태(SEO/GEO 경고, 차단 없음)와 배포 검사 판정 테스트. */
class GeoPublishReadinessTest {

    private final GeoMapper geoMapper = mock(GeoMapper.class);
    private final GeoPublishReadinessService service = new GeoPublishReadinessService(geoMapper);

    @Test
    void fullMetadataHasNoWarningsAndIsReady() {
        when(geoMapper.selectContentSnapshot(1L))
                .thenReturn(GeoTestFixtures.row(GeoTestFixtures.fullMetadata()));

        var readiness = service.readiness(1L);
        assertThat(readiness.ready()).isTrue();
        assertThat(readiness.issues()).isEmpty();
        assertThat(service.deployChecks(1L))
                .extracting(c -> c.checkCode() + ":" + c.status())
                .containsExactly(
                        "SEO_TITLE:PASS", "SEO_DESCRIPTION:PASS",
                        "KEYWORDS:PASS", "GEO_TARGET:PASS");
    }

    @Test
    void missingMetadataWarnsButNeverBlocks() {
        when(geoMapper.selectContentSnapshot(1L))
                .thenReturn(GeoTestFixtures.row(Map.of()));

        var readiness = service.readiness(1L);
        // 경고가 있어도 배포는 차단하지 않는다.
        assertThat(readiness.ready()).isTrue();
        assertThat(readiness.issues()).extracting(i -> i.code()).contains(
                "SEO_DESCRIPTION", "KEYWORDS", "GEO_TARGET");
        assertThat(readiness.issues()).allSatisfy(i -> assertThat(i.severity()).isEqualTo("WARN"));
        assertThat(service.deployChecks(1L))
                .extracting(c -> c.status())
                .doesNotContain("FAIL");
    }
}
