package com.sunset.cms.author.site.seo.service;

import com.sunset.cms.author.site.seo.dto.request.SeoGeoConfigUpdateRequest;
import com.sunset.cms.author.site.seo.dto.response.SeoGeoConfigResponse;
import com.sunset.cms.author.site.seo.mapper.SeoArtifactRefreshEventMapper;
import com.sunset.cms.author.site.seo.mapper.SeoGeoConfigMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
/**
 * SeoGeoConfigService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class SeoGeoConfigService {

    private static final String DEFAULT_SITE_KEY = "DEFAULT";
    private static final String REFRESH_REASON_CONFIG_UPDATED = "CONFIG_UPDATED";

    private final SeoGeoConfigMapper seoGeoConfigMapper;
    private final SeoArtifactRefreshEventMapper seoArtifactRefreshEventMapper;

    @Transactional(readOnly = true)
    public SeoGeoConfigResponse get(String rawSiteKey) {
        String siteKey = normalizeSiteKey(rawSiteKey);
        SeoGeoConfigResponse found = SeoGeoConfigResponse.from(seoGeoConfigMapper.selectBySiteKey(siteKey));
        if (found != null) {
            return found;
        }
        return new SeoGeoConfigResponse(null, siteKey, Map.of(), 1L, null, null);
    }

    @Transactional
    public SeoGeoConfigResponse update(
            SeoGeoConfigUpdateRequest request, UserPrincipal principal) {
        String siteKey = normalizeSiteKey(request.siteKey());
        SeoGeoConfigResponse before = SeoGeoConfigResponse.from(seoGeoConfigMapper.selectBySiteKey(siteKey));
        if (request.expectedVersion() != null && before != null
                && !request.expectedVersion().equals(before.version())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "SEO/GEO 설정 버전이 일치하지 않습니다.");
        }
        validateConfigJson(request.configJson());
        String updatedBy = principal != null ? principal.userId() : null;
        seoGeoConfigMapper.upsert(siteKey, request.configJson(), updatedBy);
        seoArtifactRefreshEventMapper.insertRefreshEvent(siteKey, REFRESH_REASON_CONFIG_UPDATED, updatedBy);
        SeoGeoConfigResponse after = SeoGeoConfigResponse.from(seoGeoConfigMapper.selectBySiteKey(siteKey));
        if (after == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "SEO/GEO 설정 저장에 실패했습니다.");
        }
        return after;
    }

    private static String normalizeSiteKey(String rawSiteKey) {
        if (rawSiteKey == null || rawSiteKey.isBlank()) {
            return DEFAULT_SITE_KEY;
        }
        return rawSiteKey.trim();
    }

    private static void validateConfigJson(Map<String, Object> configJson) {
        if (configJson == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "configJson은 필수입니다.");
        }
        validateSiteBaseUrl(configJson);
        validateRobotsAndAi(configJson);
        validateLlmIntro(configJson);
        validateSitemapConfig(configJson.get("sitemap"));
    }

    private static void validateSiteBaseUrl(Map<String, Object> configJson) {
        String baseUrl = readOptionalString(configJson, "siteBaseUrl");
        if (!baseUrl.isBlank() && !isHttpUrl(baseUrl)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "siteBaseUrl은 http/https URL이어야 합니다.");
        }
    }

    private static void validateRobotsAndAi(Map<String, Object> configJson) {
        String robotsTxt = readOptionalString(configJson, "robotsTxt");
        if (!robotsTxt.isBlank()) {
            ensureContainsUserAgentDirective("robotsTxt", robotsTxt);
        }
        String aiTxt = readOptionalString(configJson, "aiTxt");
        if (!aiTxt.isBlank()) {
            ensureContainsUserAgentDirective("aiTxt", aiTxt);
        }
        String robotsHost = readOptionalString(configJson, "robotsHost");
        if (!robotsHost.isBlank() && (robotsHost.contains("/") || robotsHost.contains(" "))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "robotsHost는 호스트명만 입력해야 합니다.");
        }
    }

    private static void validateLlmIntro(Map<String, Object> configJson) {
        String llmIntro = readOptionalString(configJson, "llmTxtIntro");
        if (llmIntro.length() > 4000) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "llmTxtIntro 길이는 4000자를 초과할 수 없습니다.");
        }
    }

    private static void validateSitemapConfig(Object sitemapObj) {
        if (sitemapObj == null) {
            return;
        }
        if (!(sitemapObj instanceof Map<?, ?> sitemapMap)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "sitemap은 객체(JSON)여야 합니다.");
        }
        int chunkSize = readOptionalPositiveInt(sitemapMap, "chunkSize", 5000);
        if (chunkSize < 100 || chunkSize > 50000) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "sitemap.chunkSize는 100~50000 범위여야 합니다.");
        }
        validateSitemapChangefreq(sitemapMap);
        validateSitemapPriority(sitemapMap);
    }

    private static void validateSitemapChangefreq(Map<?, ?> sitemapMap) {
        String changefreq = readOptionalStringFromUnknownMap(sitemapMap, "defaultChangefreq");
        if (changefreq.isBlank()) {
            return;
        }
        List<String> allow = List.of(
                "always", "hourly", "daily", "weekly", "monthly", "yearly", "never");
        if (!allow.contains(changefreq.toLowerCase())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "sitemap.defaultChangefreq 값이 올바르지 않습니다.");
        }
    }

    private static void validateSitemapPriority(Map<?, ?> sitemapMap) {
        String defaultPriority = readOptionalStringFromUnknownMap(sitemapMap, "defaultPriority");
        if (defaultPriority.isBlank()) {
            return;
        }
        try {
            double value = Double.parseDouble(defaultPriority);
            if (value < 0.0 || value > 1.0) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "sitemap.defaultPriority는 0.0~1.0 범위여야 합니다.");
            }
        } catch (NumberFormatException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "sitemap.defaultPriority는 숫자 문자열이어야 합니다.");
        }
    }

    private static String readOptionalString(Map<String, Object> map, String key) {
        Object value = map.get(key);
        if (value == null) {
            return "";
        }
        if (!(value instanceof String str)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, key + "는 문자열이어야 합니다.");
        }
        return str.trim();
    }

    private static String readOptionalStringFromUnknownMap(Map<?, ?> map, String key) {
        Object value = map.get(key);
        if (value == null) {
            return "";
        }
        if (!(value instanceof String str)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "sitemap." + key + "는 문자열이어야 합니다.");
        }
        return str.trim();
    }

    private static int readOptionalPositiveInt(Map<?, ?> map, String key, int defaultValue) {
        Object value = map.get(key);
        if (value == null) {
            return defaultValue;
        }
        if (value instanceof Number number) {
            int parsed = number.intValue();
            if (parsed <= 0) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "sitemap." + key + "는 양수여야 합니다.");
            }
            return parsed;
        }
        if (value instanceof String str) {
            try {
                int parsed = Integer.parseInt(str.trim());
                if (parsed <= 0) {
                    throw new BusinessException(ErrorCode.INVALID_INPUT, "sitemap." + key + "는 양수여야 합니다.");
                }
                return parsed;
            } catch (NumberFormatException e) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "sitemap." + key + "는 정수여야 합니다.");
            }
        }
        throw new BusinessException(ErrorCode.INVALID_INPUT, "sitemap." + key + "는 정수여야 합니다.");
    }

    private static void ensureContainsUserAgentDirective(String key, String value) {
        if (!value.contains("User-agent:")) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, key + "에는 최소 1개의 User-agent 지시문이 필요합니다.");
        }
    }

    private static boolean isHttpUrl(String value) {
        String lower = value.toLowerCase();
        return lower.startsWith("http://") || lower.startsWith("https://");
    }
}

