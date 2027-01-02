package com.sunset.cms.publish.site.service;

import com.sunset.cms.publish.site.dto.request.BannerEventRequest;
import com.sunset.cms.publish.site.dto.response.PublicBannerResponse;
import com.sunset.cms.publish.site.dto.response.PublicPopupResponse;
import com.sunset.cms.publish.site.dto.response.PublicAssetFileKeyInternalResponse;
import com.sunset.cms.publish.site.dto.response.PublicBannerInternalResponse;
import com.sunset.cms.publish.site.dto.response.PublicPopupInternalResponse;
import com.sunset.cms.infra.siteconfig.SiteFeature;
import com.sunset.cms.infra.siteconfig.service.SiteConfigService;
import com.sunset.cms.publish.site.mapper.PublicSiteMapper;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.UriUtils;

@Service
@RequiredArgsConstructor
public class PublicSiteService {

    private static final Set<String> POPUP_CHANNELS = Set.of("WEB", "MOBILE");
    private static final Set<String> BANNER_EVENT_TYPES = Set.of("IMPRESSION", "CLICK");
    private static final Set<String> BANNER_DEVICES = Set.of("MOBILE", "TABLET", "DESKTOP");
    private static final Set<String> DISMISS_POLICIES = Set.of("NONE", "ONE_DAY", "DAYS", "UNTIL_END");

    /** 레거시 Author 자산 프록시 경로. 그룹1=자산 id, 그룹2=렌디션 파일명(original이면 null). */
    private static final Pattern LEGACY_AUTHOR_ASSET_PROXY =
            Pattern.compile("^/api/admin/assets/(\\d+)/(?:original|renditions/([^/]+))$");

    private static final Pattern STORAGE_UUID_SEGMENT = Pattern.compile("^[a-fA-F0-9]{32}$");

    private final PublicSiteMapper publicSiteMapper;
    private final SiteConfigService siteConfigService;
    private final Clock clock = Clock.systemDefaultZone();

    @Transactional(readOnly = true)
    public List<PublicBannerResponse> findActiveBanners(String placement) {
        return findActiveBanners(placement, null);
    }

    /**
     * locale(ko/en 등)이 있으면 해당 언어 배너와 언어 미지정 배너만 반환한다.
     * 개인화 타게팅·A/B 변형 선택은 방문자 조건을 아는 클라이언트가 판정한다.
     */
    @Transactional(readOnly = true)
    public List<PublicBannerResponse> findActiveBanners(String placement, String locale) {
        // 사이트 설정에서 배너를 끄면 활성 배너가 있어도 노출하지 않는다.
        if (!siteConfigService.isEnabled(SiteFeature.BANNER)) {
            return List.of();
        }
        List<PublicBannerInternalResponse> rows = publicSiteMapper.selectActiveBanners(
                normalizePlacement(placement), normalizeLocale(locale), OffsetDateTime.now(clock));
        Map<String, String> legacyPublishUrls =
                resolveLegacyPublishUrls(rows.stream().map(PublicBannerInternalResponse::imageUrl).toList());
        return rows.stream().map(row -> toBannerResponse(row, legacyPublishUrls)).toList();
    }

    /**
     * 배너 노출·클릭을 기록한다. 비활성·없는 배너는 기록하지 않고 false를 반환한다.
     * A/B 그룹·변형은 배너 행 값을 복사해 클라이언트 조작으로 성과가 왜곡되지 않게 한다.
     */
    @Transactional
    public boolean recordBannerEvent(long bannerId, BannerEventRequest request) {
        if (!siteConfigService.isEnabled(SiteFeature.BANNER)) {
            return false;
        }
        if (request == null
                || request.eventType() == null
                || !BANNER_EVENT_TYPES.contains(request.eventType())) {
            return false;
        }
        String device = request.device() != null && BANNER_DEVICES.contains(request.device())
                ? request.device()
                : null;
        return publicSiteMapper.insertBannerEvent(
                        bannerId, request.eventType(), normalizeLocale(request.locale()), device,
                        normalizeVisitorKey(request.visitorKey()))
                > 0;
    }

    /** 'ko-KR'·'EN' 등을 기본 언어 코드('ko'·'en')로 정규화한다. 형식이 틀리면 null(전체 언어). */
    static String normalizeLocale(String locale) {
        if (locale == null || locale.isBlank()) {
            return null;
        }
        String primary = locale.trim().toLowerCase(Locale.ROOT).split("-")[0];
        return primary.matches("[a-z]{2}") ? primary : null;
    }

    static String normalizeVisitorKey(String visitorKey) {
        if (visitorKey == null) {
            return null;
        }
        String trimmed = visitorKey.trim();
        return trimmed.matches("[A-Za-z0-9-]{8,64}") ? trimmed : null;
    }

    @Transactional(readOnly = true)
    public List<PublicPopupResponse> findActivePopups(String channel, String path) {
        // 사이트 설정에서 팝업을 끄면 활성 팝업이 있어도 노출하지 않는다.
        if (!siteConfigService.isEnabled(SiteFeature.POPUP)) {
            return List.of();
        }
        List<PublicPopupInternalResponse> rows = publicSiteMapper.selectActivePopups(
                normalizeChannel(channel), normalizePath(path), OffsetDateTime.now(clock));
        Map<String, String> legacyPublishUrls =
                resolveLegacyPublishUrls(rows.stream().map(PublicPopupInternalResponse::imageUrl).toList());
        return rows.stream().map(row -> toPopupResponse(row, legacyPublishUrls)).toList();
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

    private static PublicBannerResponse toBannerResponse(
            PublicBannerInternalResponse row, Map<String, String> legacyPublishUrls) {
        return new PublicBannerResponse(
                row.id(),
                row.title(),
                row.placementCode(),
                publicImageUrl(row.imageUrl(), legacyPublishUrls),
                htmlToText(row.bodyHtml()),
                safeUrl(row.linkUrl()),
                "BLANK".equals(row.targetWindow()) ? "BLANK" : "SELF",
                row.sortOrder() == null ? 0 : row.sortOrder(),
                row.locale(),
                row.targeting() == null || row.targeting().isEmpty() ? null : row.targeting(),
                row.abGroup(),
                row.abVariant(),
                row.abWeight() == null ? 50 : row.abWeight());
    }

    private static PublicPopupResponse toPopupResponse(
            PublicPopupInternalResponse row, Map<String, String> legacyPublishUrls) {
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
                publicImageUrl(row.imageUrl(), legacyPublishUrls),
                safeUrl(row.linkUrl()),
                Boolean.TRUE.equals(row.openInNewWindow()),
                Boolean.TRUE.equals(row.hideForDay()),
                dismissPolicy,
                row.dismissDays(),
                row.priority() == null ? 0 : row.priority(),
                row.exposeTo());
    }

    /** 레거시 프록시 경로면 변환된 공개 경로(변환 불가면 null), 그 외에는 safeUrl 규칙을 따른다. */
    static String publicImageUrl(String imageUrl, Map<String, String> legacyPublishUrls) {
        if (imageUrl != null && parseLegacyProxyImage(imageUrl.trim()) != null) {
            return legacyPublishUrls.get(imageUrl.trim());
        }
        return safeUrl(imageUrl);
    }

    /**
     * 저장된 이미지 URL 중 레거시 Author 프록시 경로만 골라 공개 경로로 변환한다.
     * 자산 조회는 한 번의 배치 쿼리로 끝내고, 레거시 경로가 없으면 조회하지 않는다.
     * 반환 맵은 저장값(trim) → 공개 경로이며, 변환 불가 항목은 넣지 않는다.
     */
    private Map<String, String> resolveLegacyPublishUrls(Collection<String> imageUrls) {
        Map<String, LegacyProxyImage> legacyByStoredUrl = new LinkedHashMap<>();
        for (String imageUrl : imageUrls) {
            if (imageUrl == null) {
                continue;
            }
            LegacyProxyImage parsed = parseLegacyProxyImage(imageUrl.trim());
            if (parsed != null) {
                legacyByStoredUrl.putIfAbsent(imageUrl.trim(), parsed);
            }
        }
        if (legacyByStoredUrl.isEmpty()) {
            return Map.of();
        }
        Set<Long> assetIds = new LinkedHashSet<>();
        legacyByStoredUrl.values().forEach(parsed -> assetIds.add(parsed.assetId()));
        Map<Long, String> fileKeyByAssetId = new HashMap<>();
        for (PublicAssetFileKeyInternalResponse row : publicSiteMapper.selectAssetFileKeys(assetIds)) {
            if (row.id() != null && row.fileKey() != null) {
                fileKeyByAssetId.put(row.id(), row.fileKey());
            }
        }
        Map<String, String> resolved = new HashMap<>();
        legacyByStoredUrl.forEach((storedUrl, parsed) -> {
            String publishUrl = assetPublishUrl(fileKeyByAssetId.get(parsed.assetId()), parsed.rendition());
            if (publishUrl != null) {
                resolved.put(storedUrl, publishUrl);
            }
        });
        return resolved;
    }

    private record LegacyProxyImage(long assetId, String rendition) {}

    static LegacyProxyImage parseLegacyProxyImage(String trimmedUrl) {
        Matcher matcher = LEGACY_AUTHOR_ASSET_PROXY.matcher(trimmedUrl);
        if (!matcher.matches()) {
            return null;
        }
        try {
            return new LegacyProxyImage(Long.parseLong(matcher.group(1)), matcher.group(2));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /**
     * 자산 file_key({group}/{storageUuid}/v1/{파일명})에서 공개 경로를 만든다.
     * Author 자산 선택 publish 모드(asset-publish-url.ts)와 같은 규칙이다.
     * rendition이 있으면 원본 파일명 대신 그 렌디션 파일명을 쓴다.
     */
    static String assetPublishUrl(String fileKey, String rendition) {
        if (fileKey == null || fileKey.isBlank()) {
            return null;
        }
        String storageUuid = null;
        String fileName = null;
        for (String segment : fileKey.replace('\\', '/').split("/")) {
            if (segment.isEmpty()) {
                continue;
            }
            if (storageUuid == null && STORAGE_UUID_SEGMENT.matcher(segment).matches()) {
                storageUuid = segment.toLowerCase(Locale.ROOT);
            }
            fileName = segment;
        }
        if (storageUuid == null || fileName == null || fileName.equalsIgnoreCase(storageUuid)) {
            return null;
        }
        String resource = fileName;
        if (rendition != null) {
            resource = decodeRenditionName(rendition);
            if (resource == null) {
                return null;
            }
        }
        return "/assets/" + storageUuid + "/" + UriUtils.encodePathSegment(resource, StandardCharsets.UTF_8);
    }

    /** 렌디션 파일명은 단일 경로 세그먼트만 허용한다(인코딩된 슬래시·상위 경로 차단). */
    private static String decodeRenditionName(String rendition) {
        String decoded;
        try {
            decoded = UriUtils.decode(rendition, StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            return null;
        }
        if (decoded.isBlank()
                || decoded.contains("/")
                || decoded.contains("\\")
                || decoded.contains("..")) {
            return null;
        }
        return decoded;
    }

    /** http/https 절대 URL 또는 사이트 내부 절대 경로만 허용. 그 외(javascript:, data:, //host 등)는 null. */
    static String safeUrl(String url) {
        if (url == null || url.isBlank()) {
            return null;
        }
        // 탭·개행·역슬래시가 낀 프로토콜 상대 주소(/\host, \/host 등) 위장을 차단한다.
        String trimmed = url.trim().replaceAll("[\u0000-\u0020]", "");
        if (trimmed.contains("\\")) {
            return null;
        }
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
