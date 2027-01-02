package com.sunset.cms.publish.external.service;

import com.sunset.cms.api.external.dto.response.ExternalContentResponse;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.apitoken.service.ApiTokenVerifyService;
import com.sunset.cms.infra.apitoken.service.support.ApiTokenSupport;
import com.sunset.cms.infra.siteconfig.SiteFeature;
import com.sunset.cms.infra.siteconfig.service.SiteConfigService;
import com.sunset.cms.publish.content.service.PublishService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * 외부 연동 API 서비스. API 키({@code CMS_EXTERNAL_API_KEY})가 설정된
 * 경우에만 동작하고, 키 비교는 상수 시간으로 한다. 클라이언트 IP별
 * 분당 120회로 제한한다.
 */
@Service
@RequiredArgsConstructor
public class ExternalApiService {

    private static final int MAX_REQUESTS_PER_MINUTE = 120;

    private final PublishService publishService;
    private final SiteConfigService siteConfigService;
    private final ApiTokenVerifyService apiTokenVerifyService;
    private final Map<String, long[]> windows = new ConcurrentHashMap<>();
    private final Map<String, AtomicInteger> counts = new ConcurrentHashMap<>();

    @Value("${cms.external.api-key:${CMS_EXTERNAL_API_KEY:}}")
    private String apiKey;

    public SearchResultResponse<ExternalContentResponse> listContents(
            String presentedKey, String clientIp, int page, int size) {
        // 사이트 설정에서 외부 연동 API를 끄면 키가 맞아도 403으로 막는다.
        siteConfigService.requireEnabled(SiteFeature.EXTERNAL_API);
        authorize(presentedKey, clientIp);
        SearchResultResponse<ContentResponse> result =
                publishService.findAllPublished(page, Math.min(Math.max(size, 1), 100));
        List<ExternalContentResponse> items = result.items().stream().map(this::toExternal).toList();
        return SearchResultResponse.of(result.total(), result.page(), result.size(), items);
    }

    public ExternalContentResponse getContent(String presentedKey, String clientIp, String slug) {
        siteConfigService.requireEnabled(SiteFeature.EXTERNAL_API);
        authorize(presentedKey, clientIp);
        return toExternal(publishService.findPublishedBySlug(slug));
    }

    private ExternalContentResponse toExternal(ContentResponse content) {
        Object summary = content.metadata() == null ? null : content.metadata().get("summary");
        return new ExternalContentResponse(
                content.id(),
                content.title(),
                content.slug(),
                summary == null ? null : summary.toString(),
                content.publishedAt() == null ? null : content.publishedAt().toString());
    }

    private void authorize(String presentedKey, String clientIp) {
        // 발급 토큰(CONTENTS_READ 범위)이면 토큰 인증·사용량 기록 경로를 쓰고,
        // 아니면 기존 환경변수 키와 상수 시간 비교한다.
        if (presentedKey != null && presentedKey.startsWith(ApiTokenSupport.TOKEN_PREFIX)) {
            apiTokenVerifyService.verify(
                    presentedKey, ApiTokenSupport.SCOPE_CONTENTS_READ, clientIp);
            return;
        }
        if (apiKey == null || apiKey.isBlank() || presentedKey == null
                || !MessageDigest.isEqual(
                        apiKey.getBytes(StandardCharsets.UTF_8),
                        presentedKey.getBytes(StandardCharsets.UTF_8))) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        long minute = System.currentTimeMillis() / 60_000L;
        long[] window = windows.computeIfAbsent(clientIp, k -> new long[] {minute});
        AtomicInteger count = counts.computeIfAbsent(clientIp, k -> new AtomicInteger());
        synchronized (window) {
            if (window[0] != minute) {
                window[0] = minute;
                count.set(0);
            }
        }
        if (count.incrementAndGet() > MAX_REQUESTS_PER_MINUTE) {
            throw new BusinessException(ErrorCode.TOO_MANY_REQUESTS);
        }
    }
}
