package com.sunset.cms.publish.embed.controller;

import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.publish.embed.dto.response.EmbedContentResponse;
import com.sunset.cms.publish.embed.dto.response.HeadlessContentResponse;
import com.sunset.cms.publish.embed.service.EmbedPublishService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;

/**
 * 외부 임베드·헤드리스 제공 API.
 * 임베드 JSON은 허용 도메인에서 온 요청만 CORS로 열어주고,
 * 헤드리스 JSON은 HEADLESS_READ 범위 토큰(X-API-Key)이 필요하다.
 */
@Tag(name = "Embed", description = "외부 임베드·헤드리스 제공 API")
@RestController
@RequiredArgsConstructor
public class EmbedPublishController {

    private final EmbedPublishService embedPublishService;

    @Operation(summary = "임베드 콘텐츠 JSON(허용 도메인 제한)")
    @GetMapping("/api/embed/v1/{embedKey}")
    public ResponseEntity<ApiResponse<EmbedContentResponse>> embedContent(
            @PathVariable String embedKey,
            @RequestHeader(value = "Origin", required = false) String origin,
            @RequestHeader(value = "Referer", required = false) String referer) {
        EmbedContentResponse body = embedPublishService.embedContent(embedKey, origin, referer);
        ResponseEntity.BodyBuilder builder = ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "public, max-age=60")
                .header(HttpHeaders.VARY, "Origin");
        String allowedOrigin = embedPublishService.allowedOrigin(embedKey, origin, referer);
        if (allowedOrigin != null) {
            builder.header(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, allowedOrigin);
        }
        return builder.body(ApiResponse.ok(body));
    }

    @Operation(summary = "임베드 CORS 사전 요청")
    @RequestMapping(value = "/api/embed/v1/{embedKey}", method = RequestMethod.OPTIONS)
    public ResponseEntity<Void> embedPreflight(
            @PathVariable String embedKey,
            @RequestHeader(value = "Origin", required = false) String origin,
            @RequestHeader(value = "Referer", required = false) String referer) {
        String allowedOrigin = embedPublishService.allowedOrigin(embedKey, origin, referer);
        if (allowedOrigin == null) {
            return ResponseEntity.status(403).build();
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, allowedOrigin)
                .header(HttpHeaders.ACCESS_CONTROL_ALLOW_METHODS, "GET, OPTIONS")
                .header(HttpHeaders.ACCESS_CONTROL_ALLOW_HEADERS, "Accept, Content-Type")
                .header(HttpHeaders.ACCESS_CONTROL_MAX_AGE, "3600")
                .header(HttpHeaders.VARY, "Origin")
                .build();
    }

    @Operation(summary = "임베드 스크립트")
    @GetMapping(value = "/api/embed/v1/{embedKey}.js", produces = "text/javascript")
    public ResponseEntity<String> embedScript(
            @PathVariable String embedKey, HttpServletRequest request) {
        String apiBaseUrl = request.getScheme() + "://" + request.getServerName()
                + (isDefaultPort(request) ? "" : ":" + request.getServerPort());
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("text/javascript; charset=UTF-8"))
                .header(HttpHeaders.CACHE_CONTROL, "public, max-age=300")
                .body(embedPublishService.embedScript(embedKey, apiBaseUrl));
    }

    @Operation(summary = "헤드리스 콘텐츠 JSON(토큰 인증, HEADLESS_READ 범위)")
    @GetMapping("/api/external/v1/headless/{slug}")
    public ResponseEntity<ApiResponse<HeadlessContentResponse>> headless(
            @RequestHeader(value = "X-API-Key", required = false) String apiKey,
            @PathVariable String slug,
            HttpServletRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                embedPublishService.headlessContent(apiKey, request.getRemoteAddr(), slug)));
    }

    private static boolean isDefaultPort(HttpServletRequest request) {
        return ("http".equals(request.getScheme()) && request.getServerPort() == 80)
                || ("https".equals(request.getScheme()) && request.getServerPort() == 443);
    }
}
