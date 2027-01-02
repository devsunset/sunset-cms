package com.sunset.cms.author.site.quality.service.support;

import static org.assertj.core.api.Assertions.assertThat;

import com.sunset.cms.author.site.quality.service.support.AccessibilityChecker;
import com.sunset.cms.author.site.quality.service.support.ContentBlocks;
import com.sunset.cms.author.site.quality.service.support.QualityIssue;
import java.util.List;
import org.junit.jupiter.api.Test;

/** 접근성 규칙이 실제 블록 형태(metadata.blocks) 기준으로 동작하는지 고정한다. */
class AccessibilityCheckerTest {

    private static List<String> ruleCodes(String metadataJson) {
        return AccessibilityChecker.check(ContentBlocks.parse(metadataJson)).stream()
                .map(QualityIssue::ruleCode)
                .toList();
    }

    @Test
    void imageWithoutAltIsError() {
        String json = """
                {"blocks":[{"id":"b1","type":"IMAGE","data":{"webAssetId":10,"webAlt":"","mobileAlt":""}}]}
                """;
        assertThat(ruleCodes(json)).contains("A11Y_IMAGE_ALT_MISSING");
    }

    @Test
    void imageWithAltPasses() {
        String json = """
                {"blocks":[{"id":"b1","type":"IMAGE","data":{"webAssetId":10,"webAlt":"노을 지는 하늘"}}]}
                """;
        assertThat(ruleCodes(json)).isEmpty();
    }

    @Test
    void headingSkipAndFirstLevelAreWarnings() {
        String json = """
                {"blocks":[
                  {"id":"b1","type":"HEADING","data":{"text":"소제목","level":3}},
                  {"id":"b2","type":"HEADING","data":{"text":"세부","level":4}},
                  {"id":"b3","type":"HEADING","data":{"text":"본문 제목","level":2}}
                ]}
                """;
        assertThat(ruleCodes(json)).containsExactly("A11Y_HEADING_FIRST_LEVEL");
    }

    @Test
    void richTextIssuesAreFound() {
        String json = """
                {"blocks":[{"id":"b1","type":"RICH_TEXT","data":{"html":
                  "<h1>큰 제목</h1><p><a href=\\"/menu1\\">여기</a></p><p><img src=\\"/a.jpg\\"></p><table><tr><td>값</td></tr></table>"}}]}
                """;
        assertThat(ruleCodes(json))
                .contains("A11Y_HEADING_H1_IN_BODY", "A11Y_LINK_TEXT_VAGUE",
                        "A11Y_IMAGE_ALT_MISSING", "A11Y_TABLE_HEADER_MISSING");
    }

    @Test
    void lowContrastInlineColorIsError() {
        // #aaaaaa on white = 약 2.32:1 (기준 4.5:1 미달)
        String json = """
                {"blocks":[{"id":"b1","type":"RICH_TEXT","data":{"html":
                  "<p><span style=\\"color: #aaaaaa\\">흐린 글자</span></p>"}}]}
                """;
        assertThat(ruleCodes(json)).containsExactly("A11Y_COLOR_CONTRAST_LOW");
    }

    @Test
    void sufficientContrastPasses() {
        String json = """
                {"blocks":[{"id":"b1","type":"RICH_TEXT","data":{"html":
                  "<p><span style=\\"color: #1a1a1a; background-color: #ffffff\\">진한 글자</span></p>"}}]}
                """;
        assertThat(ruleCodes(json)).isEmpty();
    }

    @Test
    void duplicatedLinkTextToDifferentUrlsIsWarning() {
        String json = """
                {"blocks":[
                  {"id":"b1","type":"CTA","data":{"label":"요금 안내","href":"/menu1"}},
                  {"id":"b2","type":"CTA","data":{"label":"요금 안내","href":"/menu2"}}
                ]}
                """;
        assertThat(ruleCodes(json)).containsExactly("A11Y_LINK_TEXT_DUPLICATED");
    }

    @Test
    void galleryItemWithoutAltAndVideoWithoutDescription() {
        String json = """
                {"blocks":[
                  {"id":"b1","type":"GALLERY","data":{"title":"","items":"/a.jpg |\\n/b.jpg | 설명"}},
                  {"id":"b2","type":"VIDEO","data":{"title":"","url":"https://example.com/v","caption":""}}
                ]}
                """;
        assertThat(ruleCodes(json))
                .containsExactly("A11Y_IMAGE_ALT_MISSING", "A11Y_VIDEO_DESCRIPTION_MISSING");
    }

    @Test
    void layoutChildrenAreCheckedInOrder() {
        String json = """
                {"blocks":[{"id":"l1","type":"LAYOUT_ROW","data":{"columns":{
                  "left":[{"id":"b1","type":"IMAGE","data":{"webAssetId":1,"webAlt":""}}],
                  "right":[{"id":"b2","type":"HEADING","data":{"text":"제목","level":2}}]
                }}}]}
                """;
        assertThat(ruleCodes(json)).containsExactly("A11Y_IMAGE_ALT_MISSING");
    }
}
