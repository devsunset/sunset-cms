package com.sunset.cms.infra.elasticsearch;

import com.sunset.cms.infra.config.SearchEngineProperties;
import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.common.dto.response.ContentResponse;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** 색인 body/contentText에 메타데이터 JSON이 아닌 본문 텍스트만 들어가는지 검증한다. */
class ElasticsearchIndexServiceBodyTextTest {

    @Test
    void bodyContainsOnlyBlockTextNotMetadataJson() {
        Map<String, Object> metadata = Map.of(
                "page", Map.of("geo", Map.of("llm", Map.of(
                        "aiTopics", List.of("메뉴 가이드"),
                        "audience", "운영 담당자"))),
                "blocks", List.of(
                        Map.of("id", "b1", "type", "HEADING",
                                "data", Map.of("text", "운영 원칙", "level", 2)),
                        Map.of("id", "b2", "type", "RICH_TEXT",
                                "data", Map.of("html", "<p>검토를 거친 콘텐츠만 발행합니다.</p>"))));
        ContentResponse content = new ContentResponse(
                7L, "운영 원칙", "operating-principles", metadata, "PUBLISHED", "PUBLISHED", null,
                "author", null, null, 1, null, LocalDateTime.of(2026, 12, 1, 9, 0), null,
                null, null, null, null, null, null, null);

        Map<String, Object> doc =
                new ElasticsearchIndexService(null, new ObjectMapper(), new SearchEngineProperties("postgres")).buildContentDocument(content);

        assertThat(doc.get("body")).isEqualTo("운영 원칙 검토를 거친 콘텐츠만 발행합니다.");
        assertThat(doc.get("contentText")).isEqualTo(doc.get("body"));
        assertThat(String.valueOf(doc.get("body")))
                .doesNotContain("aiTopics", "audience", "{", "b1", "RICH_TEXT");
        assertThat(doc).containsEntry("bodyFormat", "plain-v2");
    }
}
