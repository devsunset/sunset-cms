package com.sunset.cms.publish.seo.controller;

import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.publish.seo.dto.response.SeoStatusResponse;
import com.sunset.cms.infra.siteconfig.SiteFeature;
import com.sunset.cms.infra.siteconfig.service.SiteConfigService;
import com.sunset.cms.publish.seo.service.SeoPublicFileService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
/**
 * SeoPublicFileController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@RestController
@RequiredArgsConstructor
@Tag(name = "SEO Public Files", description = "퍼블릭 SEO 파일 제공 API")
public class SeoPublicFileController {

    private static final MediaType TEXT_PLAIN_UTF8 = new MediaType("text", "plain");

    private final SeoPublicFileService seoPublicFileService;
    private final SiteConfigService siteConfigService;

    @Operation(summary = "sitemap.xml 조회", description = "사이트맵 XML(또는 분할 파트)을 반환한다.")
    @GetMapping(value = "/sitemap.xml", produces = MediaType.APPLICATION_XML_VALUE)
    public ResponseEntity<String> sitemapXml(
            @RequestParam(required = false) Integer part) {
        // 사이트 설정에서 사이트맵을 끄면 sitemap.xml 자체를 404로 막는다.
        if (!siteConfigService.isEnabled(SiteFeature.SITEMAP)) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_XML)
                .cacheControl(CacheControl.noCache())
                .body(seoPublicFileService.getSitemapXml(part));
    }

    @Operation(summary = "robots.txt 조회", description = "robots.txt를 반환한다.")
    @GetMapping(value = "/robots.txt", produces = MediaType.TEXT_PLAIN_VALUE)
    public ResponseEntity<String> robotsTxt(HttpServletRequest request) {
        return ResponseEntity.ok()
                .contentType(TEXT_PLAIN_UTF8)
                .cacheControl(CacheControl.noCache())
                .body(seoPublicFileService.getRobotsTxt(resolveHostBase(request)));
    }

    @Operation(summary = "ai.txt 조회", description = "ai.txt를 반환한다.")
    @GetMapping(value = "/ai.txt", produces = MediaType.TEXT_PLAIN_VALUE)
    public ResponseEntity<String> aiTxt() {
        return ResponseEntity.ok()
                .contentType(TEXT_PLAIN_UTF8)
                .cacheControl(CacheControl.noCache())
                .body(seoPublicFileService.getAiTxt());
    }

    @Operation(summary = "llm.txt 조회", description = "llm.txt를 반환한다.")
    @GetMapping(value = "/llm.txt", produces = MediaType.TEXT_PLAIN_VALUE)
    public ResponseEntity<String> llmTxt() {
        return ResponseEntity.ok()
                .contentType(TEXT_PLAIN_UTF8)
                .cacheControl(CacheControl.noCache())
                .header(HttpHeaders.VARY, "User-Agent")
                .body(seoPublicFileService.getLlmTxt());
    }

    @Operation(summary = "SEO 상태 조회", description = "SEO 아티팩트 최신 상태를 조회한다.")
    @GetMapping("/api/seo/status")
    public ResponseEntity<ApiResponse<SeoStatusResponse>> status() {
        return ResponseEntity.ok(ApiResponse.ok(seoPublicFileService.getStatus()));
    }

    private static String resolveHostBase(HttpServletRequest request) {
        String scheme = request.getScheme();
        String host = request.getServerName();
        int port = request.getServerPort();
        boolean defaultPort = ("http".equalsIgnoreCase(scheme) && port == 80)
                || ("https".equalsIgnoreCase(scheme) && port == 443);
        return defaultPort ? scheme + "://" + host : scheme + "://" + host + ":" + port;
    }
}

