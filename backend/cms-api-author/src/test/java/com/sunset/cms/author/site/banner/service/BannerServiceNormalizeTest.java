package com.sunset.cms.author.site.banner.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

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
    void normalizeCanonicalizesRegionLocale() {
        // ko-KR은 DB 체크(^[a-z]{2}(-[A-Z]{2})?$)를 통과하는 형태로 저장돼야 한다.
        assertThat(BannerService.normalize(request("ko-kr", null, null, null, null)).locale())
                .isEqualTo("ko-KR");
        assertThat(BannerService.normalize(request("ko-KR", null, null, null, null)).locale())
                .isEqualTo("ko-KR");
    }

    @Test
    void normalizeRejectsInvalidTargetingInsteadOfDropping() {
        // 잘못된 타게팅을 조용히 버리면 전체 노출 배너가 되므로 거부한다.
        assertThatThrownBy(() -> BannerService.normalize(request(
                " ", Map.of("visitor", "VIP"), null, null, null)))
                .isInstanceOf(com.sunset.cms.common.exception.BusinessException.class);
        assertThatThrownBy(() -> BannerService.normalize(request(
                null, Map.of("hourFrom", 25), null, null, null)))
                .isInstanceOf(com.sunset.cms.common.exception.BusinessException.class);
        assertThatThrownBy(() -> BannerService.normalize(request(
                null, Map.of("hourFrom", "9"), null, null, null)))
                .isInstanceOf(com.sunset.cms.common.exception.BusinessException.class);
        assertThatThrownBy(() -> BannerService.normalize(request(
                null, Map.of("weekdays", List.of(1, 9)), null, null, null)))
                .isInstanceOf(com.sunset.cms.common.exception.BusinessException.class);
    }

    @Test
    void normalizeRejectsHalfAbPair() {
        assertThatThrownBy(() -> BannerService.normalize(request(
                null, null, "hero-test", null, 150)))
                .isInstanceOf(com.sunset.cms.common.exception.BusinessException.class);
    }
}
