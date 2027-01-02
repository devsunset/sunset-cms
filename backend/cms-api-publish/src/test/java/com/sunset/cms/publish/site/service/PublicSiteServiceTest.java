package com.sunset.cms.publish.site.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.infra.siteconfig.SiteFeature;
import com.sunset.cms.infra.siteconfig.service.SiteConfigService;
import com.sunset.cms.publish.site.dto.request.BannerEventRequest;
import com.sunset.cms.publish.site.dto.response.PublicAssetFileKeyInternalResponse;
import com.sunset.cms.publish.site.dto.response.PublicBannerInternalResponse;
import com.sunset.cms.publish.site.dto.response.PublicPopupInternalResponse;
import com.sunset.cms.publish.site.mapper.PublicSiteMapper;
import java.time.OffsetDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * 배너·팝업 공개 조회 규칙 테스트.
 * 활성·노출 기간·채널·경로 필터와 정렬은 SQL(PublicSiteMapper.xml)이 담당하고,
 * 여기서는 파라미터 정규화와 bodyHtml→텍스트 제한, 위험 URL 차단,
 * 레거시 Author 프록시 이미지 경로의 공개 경로 변환을 고정한다.
 */
class PublicSiteServiceTest {

    private final PublicSiteMapper mapper = mock(PublicSiteMapper.class);
    private final SiteConfigService siteConfigService = mock(SiteConfigService.class);
    private final PublicSiteService service = new PublicSiteService(mapper, siteConfigService);

    @org.junit.jupiter.api.BeforeEach
    void enableFeaturesByDefault() {
        when(siteConfigService.isEnabled(any(SiteFeature.class))).thenReturn(true);
    }

    @Test
    void bannersStripHtmlAndDropUnsafeUrls() {
        when(mapper.selectActiveBanners(eq("COMMON_TOP"), eq(null), any()))
                .thenReturn(List.of(new PublicBannerInternalResponse(
                        1L,
                        "공지",
                        "COMMON_TOP",
                        "javascript:alert(1)",
                        "<p>점검 <strong>안내</strong></p><script>alert(1)</script>",
                        "https://example.com/notice",
                        "BLANK",
                        2,
                        null,
                        null,
                        "ko",
                        java.util.Map.of("visitor", "NEW"),
                        "hero-test",
                        "A",
                        70)));

        var result = service.findActiveBanners(" COMMON_TOP ");

        assertThat(result).hasSize(1);
        assertThat(result.get(0).imageUrl()).isNull();
        assertThat(result.get(0).bodyText()).isEqualTo("점검 안내");
        assertThat(result.get(0).linkUrl()).isEqualTo("https://example.com/notice");
        assertThat(result.get(0).targetWindow()).isEqualTo("BLANK");
        assertThat(result.get(0).locale()).isEqualTo("ko");
        assertThat(result.get(0).targeting()).containsEntry("visitor", "NEW");
        assertThat(result.get(0).abGroup()).isEqualTo("hero-test");
        assertThat(result.get(0).abVariant()).isEqualTo("A");
        assertThat(result.get(0).abWeight()).isEqualTo(70);
    }

    @Test
    void bannersWithoutPlacementQueryAllPlacements() {
        when(mapper.selectActiveBanners(eq(null), eq(null), any())).thenReturn(List.of());

        assertThat(service.findActiveBanners("  ")).isEmpty();
        verify(mapper).selectActiveBanners(eq(null), eq(null), any());
    }

    @Test
    void popupsNormalizeChannelAndPath() {
        OffsetDateTime exposeTo = OffsetDateTime.parse("2027-01-31T00:00:00+09:00");
        when(mapper.selectActivePopups(eq("MOBILE"), eq("/guide"), any()))
                .thenReturn(List.of(new PublicPopupInternalResponse(
                        7L,
                        "팝업",
                        "ALL",
                        "/guide",
                        "HTML",
                        "<div>첫 줄<br>둘째 줄</div>",
                        "/assets/popup.png",
                        "//evil.example.com",
                        true,
                        true,
                        "DAYS",
                        3,
                        null,
                        exposeTo,
                        1)));

        var result = service.findActivePopups("mobile", "guide?from=home#top");

        assertThat(result).hasSize(1);
        assertThat(result.get(0).bodyText()).isEqualTo("첫 줄\n둘째 줄");
        assertThat(result.get(0).imageUrl()).isEqualTo("/assets/popup.png");
        assertThat(result.get(0).linkUrl()).isNull();
        assertThat(result.get(0).dismissPolicy()).isEqualTo("DAYS");
        assertThat(result.get(0).dismissDays()).isEqualTo(3);
        assertThat(result.get(0).exposeTo()).isEqualTo(exposeTo);
    }

    @Test
    void unknownChannelFallsBackToWebAndUnknownPolicyToNone() {
        when(mapper.selectActivePopups(eq("WEB"), eq("/"), any()))
                .thenReturn(List.of(new PublicPopupInternalResponse(
                        8L, "팝업", "WEB", null, "IMAGE", null, null, null,
                        false, false, "FOREVER", null, null, null, null)));

        var result = service.findActivePopups("ALL", null);

        assertThat(result.get(0).dismissPolicy()).isEqualTo("NONE");
        assertThat(result.get(0).contentType()).isEqualTo("IMAGE");
        assertThat(result.get(0).priority()).isZero();
        assertThat(result.get(0).bodyText()).isNull();
    }

    @Test
    void bannersNormalizeLocaleToPrimaryLanguage() {
        when(mapper.selectActiveBanners(eq("HOME_TOP"), eq("en"), any())).thenReturn(List.of());

        assertThat(service.findActiveBanners("HOME_TOP", "EN-us")).isEmpty();
        verify(mapper).selectActiveBanners(eq("HOME_TOP"), eq("en"), any());
        assertThat(PublicSiteService.normalizeLocale("ko-KR")).isEqualTo("ko");
        assertThat(PublicSiteService.normalizeLocale("korean")).isNull();
        assertThat(PublicSiteService.normalizeLocale(null)).isNull();
    }

    @Test
    void bannerEventRecordsOnlyValidTypes() {
        when(mapper.insertBannerEvent(3L, "CLICK", "en", "MOBILE", "visitor-1234")).thenReturn(1);

        assertThat(service.recordBannerEvent(
                        3L, new BannerEventRequest("CLICK", "en-US", "MOBILE", "visitor-1234")))
                .isTrue();
        assertThat(service.recordBannerEvent(
                        3L, new BannerEventRequest("HOVER", null, null, null)))
                .isFalse();
        verify(mapper).insertBannerEvent(3L, "CLICK", "en", "MOBILE", "visitor-1234");
    }

    @Test
    void htmlToTextDecodesBasicEntities() {
        assertThat(PublicSiteService.htmlToText("<p>설치 &amp; 사용법 &lt;안내&gt;</p>"))
                .isEqualTo("설치 & 사용법 <안내>");
        assertThat(PublicSiteService.htmlToText("   ")).isNull();
        assertThat(PublicSiteService.htmlToText(null)).isNull();
    }

    @Test
    void bannerLegacyAuthorProxyImageIsConvertedToPublishPath() {
        String storageUuid = "0123456789abcdef0123456789abcdef";
        when(mapper.selectActiveBanners(eq("HOME_HERO"), eq(null), any()))
                .thenReturn(List.of(
                        bannerRow(1L, "/api/admin/assets/42/original"),
                        bannerRow(2L, "/api/admin/assets/42/renditions/hero%20banner.webp"),
                        bannerRow(3L, "/assets/" + storageUuid + "/already-public.png")));
        when(mapper.selectAssetFileKeys(anyCollection()))
                .thenReturn(List.of(new PublicAssetFileKeyInternalResponse(
                        42L, "ALPHA/2026/12/29/" + storageUuid + "/hero banner.png")));

        var result = service.findActiveBanners("HOME_HERO");

        assertThat(result.get(0).imageUrl()).isEqualTo("/assets/" + storageUuid + "/hero%20banner.png");
        assertThat(result.get(1).imageUrl()).isEqualTo("/assets/" + storageUuid + "/hero%20banner.webp");
        assertThat(result.get(2).imageUrl()).isEqualTo("/assets/" + storageUuid + "/already-public.png");
    }

    @Test
    void popupLegacyAuthorProxyImageIsConvertedAndUnresolvableIsDropped() {
        String storageUuid = "fedcba9876543210fedcba9876543210";
        when(mapper.selectActivePopups(eq("WEB"), eq("/"), any()))
                .thenReturn(List.of(
                        popupRow(7L, "/api/admin/assets/7/original"),
                        // 삭제됐거나 없는 자산: 프록시 경로를 그대로 내보내지 않는다.
                        popupRow(8L, "/api/admin/assets/999/original")));
        when(mapper.selectAssetFileKeys(anyCollection()))
                .thenReturn(List.of(
                        new PublicAssetFileKeyInternalResponse(7L, "ALPHA/" + storageUuid + "/v1/popup.png")));

        var result = service.findActivePopups("WEB", "/");

        assertThat(result.get(0).imageUrl()).isEqualTo("/assets/" + storageUuid + "/popup.png");
        assertThat(result.get(1).imageUrl()).isNull();
    }

    @Test
    void nonLegacyImagesDoNotQueryAssets() {
        when(mapper.selectActiveBanners(eq("HOME_TOP"), eq(null), any()))
                .thenReturn(List.of(bannerRow(1L, "https://example.com/banner.png")));

        var result = service.findActiveBanners("HOME_TOP");

        assertThat(result.get(0).imageUrl()).isEqualTo("https://example.com/banner.png");
        verify(mapper, never()).selectAssetFileKeys(anyCollection());
    }

    @Test
    void bannerToggleOffHidesBannersAndStopsEventRecording() {
        when(siteConfigService.isEnabled(SiteFeature.BANNER)).thenReturn(false);

        assertThat(service.findActiveBanners("HOME_TOP")).isEmpty();
        assertThat(service.recordBannerEvent(
                1L, new BannerEventRequest("IMPRESSION", "ko", "DESKTOP", "visitor-key-1")))
                .isFalse();
        verify(mapper, never()).selectActiveBanners(any(), any(), any());
        verify(mapper, never()).insertBannerEvent(any(Long.class), any(), any(), any(), any());
    }

    @Test
    void popupToggleOffHidesPopups() {
        when(siteConfigService.isEnabled(SiteFeature.POPUP)).thenReturn(false);

        assertThat(service.findActivePopups("WEB", "/")).isEmpty();
        verify(mapper, never()).selectActivePopups(any(), any(), any());
    }

    private static PublicBannerInternalResponse bannerRow(long id, String imageUrl) {
        return new PublicBannerInternalResponse(
                id, "배너", "HOME_HERO", imageUrl, null, null, "SELF", 0,
                null, null, null, null, null, null, null);
    }

    private static PublicPopupInternalResponse popupRow(long id, String imageUrl) {
        return new PublicPopupInternalResponse(
                id, "팝업", "WEB", null, "IMAGE", null, imageUrl, null,
                false, false, "NONE", null, null, null, 0);
    }
}
