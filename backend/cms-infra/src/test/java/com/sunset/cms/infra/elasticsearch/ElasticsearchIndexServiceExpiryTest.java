package com.sunset.cms.infra.elasticsearch;

import com.sunset.cms.infra.config.SearchEngineProperties;
import static org.assertj.core.api.Assertions.assertThat;

import co.elastic.clients.elasticsearch.core.SearchRequest;
import co.elastic.clients.elasticsearch._types.query_dsl.Query;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.common.dto.response.ContentResponse;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** ES 색인 문서의 expiresAt 포함과 검색 만료 필터 테스트. */
class ElasticsearchIndexServiceExpiryTest {

    private static ContentResponse content(LocalDateTime expiresAt) {
        return new ContentResponse(
                7L, "제목", "slug", Map.of("body", "본문"), "PUBLISHED", "PUBLISHED", null,
                "author", null, null, 1, null, LocalDateTime.of(2026, 12, 1, 9, 0), null,
                null, null, null, null, expiresAt, null, null);
    }

    @Test
    void buildContentDocumentIncludesExpiresAt() {
        var service = new ElasticsearchIndexService(null, new ObjectMapper(), new SearchEngineProperties("postgres"));
        LocalDateTime expiresAt = LocalDateTime.of(2027, 1, 15, 18, 30);

        assertThat(service.buildContentDocument(content(expiresAt)))
                .containsEntry("expiresAt", expiresAt);
        assertThat(service.buildContentDocument(content(null)))
                .doesNotContainKey("expiresAt");
    }

    @Test
    void searchRequestExcludesExpiredDocuments() {
        LocalDateTime now = LocalDateTime.of(2026, 12, 29, 21, 0);
        SearchRequest request = ElasticsearchIndexService.buildSearchRequest(
                "cms_content", "검색어", 0, 10, now);

        List<Query> filters = request.query().bool().filter();
        assertThat(filters).hasSize(2);
        // 두 번째 필터: expiresAt 없음(무기한) OR expiresAt > now
        var expiryBool = filters.get(1).bool();
        assertThat(expiryBool.minimumShouldMatch()).isEqualTo("1");
        assertThat(expiryBool.should()).hasSize(2);
        assertThat(expiryBool.should().get(0).bool().mustNot().get(0).exists().field())
                .isEqualTo("expiresAt");
        var range = expiryBool.should().get(1).range().date();
        assertThat(range.field()).isEqualTo("expiresAt");
        assertThat(range.gt()).isEqualTo(now.toString());
    }
}
