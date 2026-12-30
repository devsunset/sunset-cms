package com.sunset.cms.publish.css.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.sunset.cms.publish.css.service.PublishCssThemeService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;

/** 해시 URL 응답의 text/css·장기 캐시·ETag 규칙 테스트. */
class PublishCssThemeControllerTest {

    private final PublishCssThemeService service = mock(PublishCssThemeService.class);
    private final PublishCssThemeController controller = new PublishCssThemeController(service);
    private final String hash = "a".repeat(64);

    @Test
    void cssBodyIsTextCssWithImmutableCacheAndEtag() {
        when(service.cssBodyByHash(hash)).thenReturn("body { color: red; }");
        ResponseEntity<String> response = controller.cssBody(hash, new MockHttpServletRequest());
        assertThat(response.getStatusCode().value()).isEqualTo(200);
        assertThat(response.getHeaders().getContentType().toString()).contains("text/css");
        assertThat(response.getHeaders().getCacheControl()).contains("immutable").contains("max-age=31536000");
        assertThat(response.getHeaders().getETag()).isEqualTo("\"" + hash + "\"");
        assertThat(response.getBody()).isEqualTo("body { color: red; }");
    }

    @Test
    void matchingEtagReturns304() {
        when(service.cssBodyByHash(hash)).thenReturn("body { color: red; }");
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader(HttpHeaders.IF_NONE_MATCH, "\"" + hash + "\"");
        ResponseEntity<String> response = controller.cssBody(hash, request);
        assertThat(response.getStatusCode().value()).isEqualTo(304);
        assertThat(response.getBody()).isNull();
    }

    @Test
    void unknownHashReturns404Css() {
        when(service.cssBodyByHash(hash)).thenReturn(null);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader(HttpHeaders.IF_NONE_MATCH, "*");
        ResponseEntity<String> response = controller.cssBody(hash, request);
        assertThat(response.getStatusCode().value()).isEqualTo(404);
        assertThat(response.getHeaders().getContentType().toString()).contains("text/css");
        assertThat(response.getHeaders().getCacheControl()).contains("no-store");
    }
}
