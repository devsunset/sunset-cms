package com.sunset.cms.publish.site.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.publish.site.dto.row.PublicBannerRow;
import com.sunset.cms.publish.site.dto.row.PublicPopupRow;
import com.sunset.cms.publish.site.mapper.PublicSiteMapper;
import java.time.OffsetDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * 배너·팝업 공개 조회 규칙 테스트.
 * 활성·노출 기간·채널·경로 필터와 정렬은 SQL(PublicSiteMapper.xml)이 담당하고,
 * 여기서는 파라미터 정규화와 bodyHtml→텍스트 제한, 위험 URL 차단을 고정한다.
 */
class PublicSiteServiceTest {

    private final PublicSiteMapper mapper = mock(PublicSiteMapper.class);
    private final PublicSiteService service = new PublicSiteService(mapper);

    @Test
    void bannersStripHtmlAndDropUnsafeUrls() {
        when(mapper.selectActiveBanners(eq("COMMON_TOP"), any()))
                .thenReturn(List.of(new PublicBannerRow(
                        1L,
                        "공지",
                        "COMMON_TOP",
                        "javascript:alert(1)",
                        "<p>점검 <strong>안내</strong></p><script>alert(1)</script>",
                        "https://example.com/notice",
                        "BLANK",
                        2,
                        null,
                        null)));

        var result = service.findActiveBanners(" COMMON_TOP ");

        assertThat(result).hasSize(1);
        assertThat(result.get(0).imageUrl()).isNull();
        assertThat(result.get(0).bodyText()).isEqualTo("점검 안내");
        assertThat(result.get(0).linkUrl()).isEqualTo("https://example.com/notice");
        assertThat(result.get(0).targetWindow()).isEqualTo("BLANK");
    }

    @Test
    void bannersWithoutPlacementQueryAllPlacements() {
        when(mapper.selectActiveBanners(eq(null), any())).thenReturn(List.of());

        assertThat(service.findActiveBanners("  ")).isEmpty();
        verify(mapper).selectActiveBanners(eq(null), any());
    }

    @Test
    void popupsNormalizeChannelAndPath() {
        OffsetDateTime exposeTo = OffsetDateTime.parse("2027-01-31T00:00:00+09:00");
        when(mapper.selectActivePopups(eq("MOBILE"), eq("/finance"), any()))
                .thenReturn(List.of(new PublicPopupRow(
                        7L,
                        "팝업",
                        "ALL",
                        "/finance",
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

        var result = service.findActivePopups("mobile", "finance?from=home#top");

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
                .thenReturn(List.of(new PublicPopupRow(
                        8L, "팝업", "WEB", null, "IMAGE", null, null, null,
                        false, false, "FOREVER", null, null, null, null)));

        var result = service.findActivePopups("ALL", null);

        assertThat(result.get(0).dismissPolicy()).isEqualTo("NONE");
        assertThat(result.get(0).contentType()).isEqualTo("IMAGE");
        assertThat(result.get(0).priority()).isZero();
        assertThat(result.get(0).bodyText()).isNull();
    }

    @Test
    void htmlToTextDecodesBasicEntities() {
        assertThat(PublicSiteService.htmlToText("<p>금리 &amp; 환율 &lt;안내&gt;</p>"))
                .isEqualTo("금리 & 환율 <안내>");
        assertThat(PublicSiteService.htmlToText("   ")).isNull();
        assertThat(PublicSiteService.htmlToText(null)).isNull();
    }
}
