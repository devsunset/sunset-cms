package com.sunset.cms.publish.css.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.sunset.cms.publish.css.dto.response.PublishCssThemeInternalResponse;
import com.sunset.cms.publish.css.mapper.PublishCssThemeMapper;
import org.junit.jupiter.api.Test;

/** 공개 CSS 테마 해석 결과 변환 테스트. 우선순위 자체는 SQL이 담당한다. */
class PublishCssThemeServiceTest {

    private final PublishCssThemeMapper mapper = mock(PublishCssThemeMapper.class);
    private final PublishCssThemeService service = new PublishCssThemeService(mapper);

    @Test
    void resolveReturnsHashUrlAndBasis() {
        String hash = "a".repeat(64);
        when(mapper.selectResolvedTheme(3L, 7L, false)).thenReturn(new PublishCssThemeInternalResponse(
                2L, "메뉴 테마", "body { color: blue; }", 3, hash, "MENU", 3L));
        var resolved = service.resolve(3L, 7L, false);
        assertThat(resolved.cssUrl()).isEqualTo("/api/publish/css-theme/" + hash + ".css");
        assertThat(resolved.scope()).isEqualTo("MENU");
    }

    @Test
    void resolveWithoutAssignmentIsNull() {
        when(mapper.selectResolvedTheme(null, null, true)).thenReturn(null);
        assertThat(service.resolve(null, null, true)).isNull();
    }

    @Test
    void cssBodyByHashReturnsBodyOrNull() {
        String hash = "b".repeat(64);
        when(mapper.selectThemeByHash(hash)).thenReturn(new PublishCssThemeInternalResponse(
                1L, "테마", "body { color: red; }", 1, hash, null, null));
        assertThat(service.cssBodyByHash(hash)).isEqualTo("body { color: red; }");
        when(mapper.selectThemeByHash("c".repeat(64))).thenReturn(null);
        assertThat(service.cssBodyByHash("c".repeat(64))).isNull();
    }
}
