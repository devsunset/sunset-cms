package com.sunset.cms.author.site.banner.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.sunset.cms.author.site.banner.dto.request.BannerUpsertRequest;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** 배너 언어·개인화 타게팅·A/B 필드 정규화 규칙 테스트. */
class BannerServiceNormalizeTest {

    private static BannerUpsertRequest request(
            String locale, Map<String, Object> targeting, String abGroup, String abVariant, Integer abWeight) {
        return new BannerUpsertRequest(
                "제목", "HOME_HERO", null, null, "/menu1", "SELF", 1, null, null, true,
                locale, targeting, abGroup, abVariant, abWeight);
    }

    @Test
    void normalizeKeepsValidTargetingAndAb() {
        var normalized = BannerService.normalize(request(
                "EN",
                Map.of("visitor", "NEW", "device", "MOBILE", "hourFrom", 9, "hourTo", 18,
                        "weekdays", List.of(1, 2, 3, 4, 5), "unknown", "x"),
                "hero-test", "A", 70));

        assertThat(normalized.locale()).isEqualTo("en");
        assertThat(normalized.targeting())
                .containsEntry("visitor", "NEW")
                .containsEntry("device", "MOBILE")
                .containsEntry("hourFrom", 9)
                .doesNotContainKey("unknown");
        assertThat(normalized.abGroup()).isEqualTo("hero-test");
        assertThat(normalized.abVariant()).isEqualTo("A");
        assertThat(normalized.abWeight()).isEqualTo(70);
    }

    @Test
    void normalizeDropsInvalidTargetingAndHalfAb() {
        var normalized = BannerService.normalize(request(
                " ", Map.of("visitor", "VIP", "hourFrom", 25), "hero-test", null, 150));

        assertThat(normalized.locale()).isNull();
        assertThat(normalized.targeting()).isNull();
        assertThat(normalized.abGroup()).isNull();
        assertThat(normalized.abVariant()).isNull();
        assertThat(normalized.abWeight()).isEqualTo(100);
    }
}
