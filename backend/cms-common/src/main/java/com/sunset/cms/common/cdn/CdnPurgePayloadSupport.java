package com.sunset.cms.common.cdn;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * CDN purge 웹훅 페이로드 구성(Author 수동 발송·Worker 발행 후처리 공용).
 *
 * <p>수신 측은 {@code urls} 목록을 CDN별 purge API로 전달하면 된다.
 * 공개 기준 URL이 설정된 대상은 절대 URL로, 없으면 경로만 보낸다.</p>
 */
@Component
public class CdnPurgePayloadSupport {

    private final ObjectMapper objectMapper = new ObjectMapper();

    /** 콘텐츠 슬러그 기준 purge 대상 경로 목록(상세, 홈, 사이트맵). */
    public List<String> pathsForSlug(String slug) {
        List<String> paths = new ArrayList<>();
        if (slug != null && !slug.isBlank()) {
            paths.add("/" + slug.trim().replaceAll("^/+", ""));
        }
        paths.add("/");
        paths.add("/sitemap.xml");
        return paths;
    }

    /** 경로 목록에 공개 기준 URL을 붙인다. 기준 URL이 없으면 경로 그대로 반환한다. */
    public List<String> urlsFor(String publicBaseUrl, List<String> paths) {
        if (publicBaseUrl == null || publicBaseUrl.isBlank()) {
            return List.copyOf(paths);
        }
        String base = publicBaseUrl.trim().replaceAll("/+$", "");
        return paths.stream().map(path -> base + path).toList();
    }

    /** 웹훅 본문 JSON을 만든다. */
    public String buildBody(
            String eventType, String deliveryId, Long contentId, String slug, List<String> urls) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("event", eventType);
        body.put("deliveryId", deliveryId);
        body.put("contentId", contentId);
        body.put("slug", slug);
        body.put("urls", urls);
        body.put("timestamp", Instant.now().toString());
        try {
            return objectMapper.writeValueAsString(body);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("CDN purge 페이로드 생성에 실패했습니다.", e);
        }
    }

    /** URL 목록을 로그 저장용 JSON 배열 문자열로 만든다. */
    public String urlsJson(List<String> urls) {
        try {
            return objectMapper.writeValueAsString(urls);
        } catch (JsonProcessingException e) {
            return "[]";
        }
    }
}
