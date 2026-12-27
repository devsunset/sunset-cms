package com.sunset.cms.publish.site.service;

import com.sunset.cms.publish.site.dto.response.PublicBannerResponse;
import com.sunset.cms.publish.site.dto.response.PublicPopupResponse;
import com.sunset.cms.publish.site.dto.row.PublicBannerRow;
import com.sunset.cms.publish.site.dto.row.PublicPopupRow;
import com.sunset.cms.publish.site.mapper.PublicSiteMapper;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * PublicSiteService 클래스.
 *
 * 배너·팝업 공개 조회. 백엔드에는 HTML 정제기(jsoup 등)가 없어 bodyHtml 원문을
 * 공개 API로 내보내지 않고 태그를 제거한 텍스트(bodyText)로 제한한다.
 * 이미지·링크는 http/https 또는 사이트 내부 경로만 통과시켜 javascript: 등
 * 위험 스킴이 공개 화면에 닿지 않게 한다.
 */
@Service
@RequiredArgsConstructor
public class PublicSiteService {

    private static final Set<String> POPUP_CHANNELS = Set.of("WEB", "MOBILE");
    private static final Set<String> DISMISS_POLICIES = Set.of("NONE", "ONE_DAY", "DAYS", "UNTIL_END");

    private final PublicSiteMapper publicSiteMapper;
    private final Clock clock = Clock.systemDefaultZone();

    @Transactional(readOnly = true)
    public List<PublicBannerResponse> findActiveBanners(String placement) {
        String normalizedPlacement = normalizePlacement(placement);
        return publicSiteMapper
                .selectActiveBanners(normalizedPlacement, OffsetDateTime.now(clock))
                .stream()
                .map(PublicSiteService::toBannerResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PublicPopupResponse> findActivePopups(String channel, String path) {
        return publicSiteMapper
                .selectActivePopups(normalizeChannel(channel), normalizePath(path), OffsetDateTime.now(clock))
                .stream()
                .map(PublicSiteService::toPopupResponse)
                .toList();
    }

    static String normalizePlacement(String placement) {
        if (placement == null || placement.isBlank()) {
            return null;
        }
        return placement.trim();
    }

    /** 알 수 없는 채널은 WEB으로 본다(ALL은 저장값 전용, 조회 채널이 아니다). */
    static String normalizeChannel(String channel) {
        if (channel == null) {
            return "WEB";
        }
        String upper = channel.trim().toUpperCase(Locale.ROOT);
        return POPUP_CHANNELS.contains(upper) ? upper : "WEB";
    }

    /** target_path 접두 매칭 기준 경로. 선행 슬래시를 보장하고 쿼리·프래그먼트는 버린다. */
    static String normalizePath(String path) {
        if (path == null || path.isBlank()) {
            return "/";
        }
        String trimmed = path.trim();
        int query = trimmed.indexOf('?');
        if (query >= 0) {
            trimmed = trimmed.substring(0, query);
        }
        int fragment = trimmed.indexOf('#');
        if (fragment >= 0) {
            trimmed = trimmed.substring(0, fragment);
        }
        if (trimmed.isBlank()) {
            return "/";
        }
        return trimmed.startsWith("/") ? trimmed : "/" + trimmed;
    }

    private static PublicBannerResponse toBannerResponse(PublicBannerRow row) {
        return new PublicBannerResponse(
                row.id(),
                row.title(),
                row.placementCode(),
                safeUrl(row.imageUrl()),
                htmlToText(row.bodyHtml()),
                safeUrl(row.linkUrl()),
                "BLANK".equals(row.targetWindow()) ? "BLANK" : "SELF",
                row.sortOrder() == null ? 0 : row.sortOrder());
    }

    private static PublicPopupResponse toPopupResponse(PublicPopupRow row) {
        String dismissPolicy =
                row.dismissPolicy() != null && DISMISS_POLICIES.contains(row.dismissPolicy())
                        ? row.dismissPolicy()
                        : "NONE";
        return new PublicPopupResponse(
                row.id(),
                row.title(),
                row.channel(),
                row.targetPath(),
                "IMAGE".equals(row.contentType()) ? "IMAGE" : "HTML",
                htmlToText(row.bodyHtml()),
                safeUrl(row.imageUrl()),
                safeUrl(row.linkUrl()),
                Boolean.TRUE.equals(row.openInNewWindow()),
                Boolean.TRUE.equals(row.hideForDay()),
                dismissPolicy,
                row.dismissDays(),
                row.priority() == null ? 0 : row.priority(),
                row.exposeTo());
    }

    /** http/https 절대 URL 또는 사이트 내부 절대 경로만 허용. 그 외(javascript:, data:, //host 등)는 null. */
    static String safeUrl(String url) {
        if (url == null || url.isBlank()) {
            return null;
        }
        String trimmed = url.trim();
        String lower = trimmed.toLowerCase(Locale.ROOT);
        if (lower.startsWith("https://") || lower.startsWith("http://")) {
            return trimmed;
        }
        if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
            return trimmed;
        }
        return null;
    }

    /**
     * bodyHtml을 표시용 텍스트로 변환한다. script/style 블록을 먼저 제거하고
     * 나머지 태그는 줄바꿈·공백으로 바꾼 뒤 기본 엔티티만 복원한다.
     * 정제기가 없는 상태에서 원문 HTML을 공개하지 않기 위한 제한이다.
     */
    static String htmlToText(String html) {
        if (html == null || html.isBlank()) {
            return null;
        }
        String withoutScripts =
                html.replaceAll("(?is)<(script|style|iframe|object|embed)[^>]*>.*?</\\1>", " ");
        String withBreaks =
                withoutScripts.replaceAll("(?i)<br\\s*/?>|</(p|div|li|h[1-6]|tr)>", "\n");
        String text = withBreaks.replaceAll("<[^>]*>", " ");
        text = text.replace("&nbsp;", " ")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace("&quot;", "\"")
                .replace("&#39;", "'")
                .replace("&amp;", "&");
        StringBuilder out = new StringBuilder();
        for (String line : text.split("\n")) {
            String collapsed = line.replaceAll("\\s+", " ").trim();
            if (!collapsed.isEmpty()) {
                if (out.length() > 0) {
                    out.append('\n');
                }
                out.append(collapsed);
            }
        }
        return out.length() == 0 ? null : out.toString();
    }
}
