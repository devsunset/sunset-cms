package com.sunset.cms.author.site.css.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.sunset.cms.common.css.CssThemeValidationError;
import com.sunset.cms.common.css.CssThemeValidator;
import java.util.List;
import org.junit.jupiter.api.Test;

/** CSS 테마 보안 검증 규칙 테스트. 차단 사유는 줄 번호와 쉬운 설명으로 나와야 한다. */
class CssThemeValidatorTest {

    @Test
    void allowsNormalCssAndRelativeImportAndDataImage() {
        String css = """
                @import "/css/base.css";
                :root { --primary: 26 90% 37%; }
                .hero { background-image: url("data:image/png;base64,iVBORw0KGgo="); }
                /* @import url(https://evil.invalid/x.css); 주석 속 코드는 검사 대상이 아니다 */
                a { color: hsl(var(--primary)); }
                """;
        assertThat(CssThemeValidator.validate(css)).isEmpty();
    }

    @Test
    void blocksExternalImportWithLineNumber() {
        String css = "body { color: red; }\n@import url(\"https://evil.invalid/x.css\");\n";
        List<CssThemeValidationError> errors = CssThemeValidator.validate(css);
        assertThat(errors).hasSize(1);
        assertThat(errors.get(0).line()).isEqualTo(2);
        assertThat(errors.get(0).message()).contains("2번째 줄").contains("@import");
    }

    @Test
    void blocksEscapedImportAndProtocolRelativeImport() {
        assertThat(CssThemeValidator.validate("@\\69 mport 'https://evil.invalid/x.css';"))
                .isNotEmpty();
        assertThat(CssThemeValidator.validate("@import '//evil.invalid/x.css';")).isNotEmpty();
    }

    @Test
    void blocksExternalImportBypasses() {
        assertThat(CssThemeValidator.validate("@import\"https://evil.invalid/x.css\";")).isNotEmpty();
        assertThat(CssThemeValidator.validate("@import \"ht\ttps://evil.invalid/x.css\";")).isNotEmpty();
        assertThat(CssThemeValidator.validate("@import \"/\\\\evil.invalid/x.css\";")).isNotEmpty();
        assertThat(CssThemeValidator.validate("@\\69\r\nmport \"https://evil.invalid/x.css\";"))
                .isNotEmpty();
        assertThat(CssThemeValidator.validate(
                        ".a{content:\"/*\";width:expression(alert(1))} .b{content:\"*/\"}"))
                .isNotEmpty();
        assertThat(CssThemeValidator.validate(".a{content:\"\\ffffff\"}")).isEmpty();
    }

    @Test
    void blocksScriptUrlsEvenWithTabs() {
        assertThat(CssThemeValidator.validate(".a { background: url(javascript:alert(1)); }"))
                .isNotEmpty();
        assertThat(CssThemeValidator.validate(".a { background: url(\"java\tscript:alert(1)\"); }"))
                .isNotEmpty();
        assertThat(CssThemeValidator.validate(".a { background: url(data:text/html,<script>1</script>); }"))
                .isNotEmpty();
    }

    @Test
    void blocksExpressionBehaviorAndMozBinding() {
        String css = """
                .a { width: expression(alert(1)); }
                .b { behavior: url(x.htc); }
                .c { -moz-binding: url(x.xml#xss); }
                """;
        List<CssThemeValidationError> errors = CssThemeValidator.validate(css);
        assertThat(errors).extracting(CssThemeValidationError::line).containsExactly(1, 2, 3);
    }

    @Test
    void blocksHtmlBreakoutAndOversize() {
        assertThat(CssThemeValidator.validate("a { color: red; } </style><script>alert(1)</script>"))
                .isNotEmpty();
        String big = "a { color: red; }\n".repeat(40_000);
        List<CssThemeValidationError> errors = CssThemeValidator.validate(big);
        assertThat(errors).hasSize(1);
        assertThat(errors.get(0).message()).contains("512KB");
    }

    @Test
    void hashIsSha256Hex() {
        assertThat(CssThemeValidator.contentHash("abc"))
                .isEqualTo("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    }
}
