package com.sunset.cms.publish.css.controller;

import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.publish.css.dto.response.PublishCssThemeResponse;
import com.sunset.cms.publish.css.service.PublishCssThemeService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 공개 CSS 테마 API.
 * 적용 테마 정보는 캐시하지 않고(할당 변경 즉시 반영), 해시 URL 본문은
 * 내용이 바뀌면 해시가 바뀌므로 장기 캐시(immutable)로 내려준다.
 */
@Tag(name = "Publish CSS Theme", description = "공개 CSS 테마 조회 API (View 전용)")
@RestController
@RequestMapping("/api/publish/css-theme")
@Validated
@RequiredArgsConstructor
public class PublishCssThemeController {

    private static final MediaType TEXT_CSS_UTF8 = new MediaType("text", "css", StandardCharsets.UTF_8);

    private final PublishCssThemeService publishCssThemeService;

    @Operation(
            summary = "적용 CSS 테마 조회",
            description = "게시물 > 메뉴(상위 메뉴 상속) > 메인(home=true) > 전체 우선순위로 적용될 테마와 해시 URL을 반환한다. "
                    + "적용된 테마가 없으면 data가 null이다. 인증 없이 호출 가능.")
    @PreAuthorize("isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')")
    @GetMapping
    public ResponseEntity<ApiResponse<PublishCssThemeResponse>> resolve(
            @RequestParam(required = false) @Positive Long menuId,
            @RequestParam(required = false) @Positive Long contentId,
            @RequestParam(required = false, defaultValue = "false") boolean home) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache())
                .body(ApiResponse.ok(publishCssThemeService.resolve(menuId, contentId, home)));
    }

    @Operation(
            summary = "CSS 테마 본문 조회(해시 URL)",
            description = "해시에 해당하는 CSS 본문을 text/css로 반환한다. 본문이 바뀌면 해시가 바뀌므로 장기 캐시한다.")
    @PreAuthorize("isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')")
    @GetMapping("/{contentHash}.css")
    public ResponseEntity<String> cssBody(
            @PathVariable @Pattern(regexp = "[0-9a-f]{64}", message = "CSS 테마 해시 형식이 올바르지 않습니다.")
            String contentHash,
            HttpServletRequest request) {
        String cssBody = publishCssThemeService.cssBodyByHash(contentHash);
        if (cssBody == null) {
            return ResponseEntity.status(404)
                    .contentType(TEXT_CSS_UTF8)
                    .cacheControl(CacheControl.noStore())
                    .body("/* CSS theme not found. */\n");
        }
        String eTag = "\"" + contentHash + "\"";
        String ifNoneMatch = request.getHeader(HttpHeaders.IF_NONE_MATCH);
        if (ifNoneMatch != null && (ifNoneMatch.contains(eTag) || "*".equals(ifNoneMatch.trim()))) {
            return ResponseEntity.status(304)
                    .eTag(eTag)
                    .cacheControl(longCache())
                    .build();
        }
        return ResponseEntity.ok()
                .contentType(TEXT_CSS_UTF8)
                .cacheControl(longCache())
                .eTag(eTag)
                .body(cssBody);
    }

    private static CacheControl longCache() {
        return CacheControl.maxAge(365, TimeUnit.DAYS).cachePublic().immutable();
    }
}
