package com.sunset.cms.infra.elasticsearch;

import co.elastic.clients.elasticsearch.ElasticsearchClient;
import co.elastic.clients.elasticsearch._types.ElasticsearchException;
import co.elastic.clients.elasticsearch._types.Refresh;
import co.elastic.clients.elasticsearch.core.CountRequest;
import co.elastic.clients.elasticsearch.core.DeleteRequest;
import co.elastic.clients.elasticsearch.core.IndexRequest;
import co.elastic.clients.elasticsearch.core.SearchRequest;
import co.elastic.clients.elasticsearch.core.SearchResponse;
import co.elastic.clients.elasticsearch.indices.DeleteIndexRequest;
import co.elastic.clients.elasticsearch.indices.CreateIndexRequest;
import co.elastic.clients.elasticsearch.indices.ExistsRequest;
import co.elastic.clients.elasticsearch.indices.PutMappingRequest;
import co.elastic.clients.elasticsearch._types.query_dsl.TextQueryType;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.time.LocalDateTime;
import java.lang.reflect.Array;
import java.util.HashMap;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Locale;
import java.util.Set;

/**
 * Elasticsearch indexing and search for published content.
 * <p>Indexing failures throw BusinessException with SEARCH_FAILED; callers may handle best-effort.</p>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ElasticsearchIndexService {

    @Value("${elasticsearch.content-index:cms_content}")
    private String contentIndex;

    private static final int MAX_QUERY_LENGTH = 500;
    private static final int MAX_FROM = 10000;
    private static final int MAX_EXTRACTED_TEXT_LENGTH = 20000;
    private static final String STANDARD_ANALYZER = "standard";
    private static final String STATUS_FIELD = "status";
    private static final String STATUS_PUBLISHED = "PUBLISHED";
    private static final String EXPIRES_AT_FIELD = "expiresAt";
    private static final Set<String> PREFERRED_TEXT_KEYS = Set.of(
            "body",
            "bodyHtml",
            "content",
            "text",
            "description",
            "summary",
            "excerpt"
    );

    private final ElasticsearchClient esClient;
    private final ObjectMapper objectMapper;

    @PostConstruct
    public void ensureIndexExists() {
        try {
            boolean exists = esClient.indices()
                    .exists(ExistsRequest.of(e -> e.index(contentIndex)))
                    .value();

            if (!exists) {
                createContentIndexIfAbsent();
            } else {
                // 기존 인덱스에도 expiresAt 매핑을 추가한다(추가 전용이라 기존 문서에 영향 없음).
                // 매핑만으로는 기존 문서에 값이 채워지지 않으므로, 만료 콘텐츠 제외를
                // 기존 문서까지 적용하려면 재색인(검색 관리)이 한 번 필요하다.
                ensureExpiresAtMapping();
            }
        } catch (IOException e) {
            log.warn("Could not ensure Elasticsearch index exists: {}", contentIndex, e);
        }
    }

    /** Creates the index if missing; ignores resource_already_exists_exception races. */
    private void createContentIndexIfAbsent() throws IOException {
        try {
            esClient.indices().create(CreateIndexRequest.of(c -> c
                    .index(contentIndex)
                    .mappings(m -> m
                            .properties("title", p -> p.text(t -> t.analyzer(STANDARD_ANALYZER)))
                            .properties("slug", p -> p.keyword(k -> k))
                            .properties("body", p -> p.text(t -> t.analyzer(STANDARD_ANALYZER)))
                            .properties("contentText", p -> p.text(t -> t.analyzer(STANDARD_ANALYZER)))
                            .properties(STATUS_FIELD, p -> p.keyword(k -> k))
                            .properties("authorId", p -> p.keyword(k -> k))
                            .properties("createdAt", p -> p.date(d -> d))
                            .properties(EXPIRES_AT_FIELD, p -> p.date(d -> d))
                    )
            ));
            log.info("Created Elasticsearch index: {}", contentIndex);
        } catch (ElasticsearchException e) {
            if (isResourceAlreadyExists(e)) {
                log.info("Elasticsearch index already exists (idempotent): {}", contentIndex);
            } else {
                throw e;
            }
        }
    }

    /** 기존 인덱스에 expiresAt(date) 매핑을 추가한다. 이미 있으면 ES가 무시한다. */
    private void ensureExpiresAtMapping() throws IOException {
        esClient.indices().putMapping(PutMappingRequest.of(m -> m
                .index(contentIndex)
                .properties(EXPIRES_AT_FIELD, p -> p.date(d -> d))));
    }

    private static boolean isResourceAlreadyExists(ElasticsearchException e) {
        if (e.error() != null && "resource_already_exists_exception".equals(e.error().type())) {
            return true;
        }
        String msg = e.getMessage();
        return msg != null && msg.contains("resource_already_exists_exception");
    }

    private static String searchTextFromMetadata(ObjectMapper mapper, Map<String, Object> metadata) {
        if (metadata == null || metadata.isEmpty()) {
            return "";
        }
        try {
            return mapper.writeValueAsString(metadata);
        } catch (JsonProcessingException e) {
            return "";
        }
    }

    private static String extractContentText(Map<String, Object> metadata) {
        if (metadata == null || metadata.isEmpty()) {
            return "";
        }
        List<String> chunks = new ArrayList<>();
        appendPreferredText(metadata, chunks);
        appendAllText(metadata, chunks);
        if (chunks.isEmpty()) {
            return "";
        }
        String joined = String.join(" ", chunks).replaceAll("\\s+", " ").trim();
        if (joined.length() > MAX_EXTRACTED_TEXT_LENGTH) {
            return joined.substring(0, MAX_EXTRACTED_TEXT_LENGTH);
        }
        return joined;
    }

    private static void appendPreferredText(Map<String, Object> metadata, List<String> chunks) {
        for (Map.Entry<String, Object> entry : metadata.entrySet()) {
            String key = entry.getKey();
            if (key != null && PREFERRED_TEXT_KEYS.contains(key.toLowerCase(Locale.ROOT))) {
                appendAllText(entry.getValue(), chunks);
            }
        }
    }

    private static void appendAllText(Object value, List<String> chunks) {
        if (value == null) {
            return;
        }
        if (value instanceof String text) {
            String normalized = text.replaceAll("<[^>]+>", " ").replaceAll("\\s+", " ").trim();
            if (!normalized.isEmpty()) {
                chunks.add(normalized);
            }
            return;
        }
        if (value instanceof Number || value instanceof Boolean) {
            chunks.add(String.valueOf(value));
            return;
        }
        if (value instanceof Map<?, ?> map) {
            for (Object nestedValue : map.values()) {
                appendAllText(nestedValue, chunks);
            }
            return;
        }
        if (value instanceof Iterable<?> iterable) {
            for (Object nestedValue : iterable) {
                appendAllText(nestedValue, chunks);
            }
            return;
        }
        if (value.getClass().isArray()) {
            int length = Array.getLength(value);
            for (int i = 0; i < length; i++) {
                appendAllText(Array.get(value, i), chunks);
            }
        }
    }

    /**
     * Builds Elasticsearch index document from ContentResponse.
     * The index field named body stores metadata JSON for full-text search.
     */
    public Map<String, Object> buildContentDocument(ContentResponse content) {
        String searchText = searchTextFromMetadata(objectMapper, content.metadata());
        Map<String, Object> doc = new HashMap<>();
        doc.put("title", content.title());
        if (content.slug() != null) {
            doc.put("slug", content.slug());
        }
        doc.put("body", searchText);
        doc.put("contentText", extractContentText(content.metadata()));
        doc.put(STATUS_FIELD, content.serviceStatus());
        doc.put("authorId", content.authorId());
        if (content.createdAt() != null) {
            doc.put("createdAt", content.createdAt());
        }
        if (content.expiresAt() != null) {
            doc.put(EXPIRES_AT_FIELD, content.expiresAt());
        }
        return doc;
    }

    public void indexContent(Long contentId, Map<String, Object> document) {
        try {
            // refresh를 기다려 색인 직후 검색에 바로 보이게 한다(기본 1초 지연 제거).
            esClient.index(IndexRequest.of(i -> i
                    .index(contentIndex)
                    .id(String.valueOf(contentId))
                    .document(document)
                    .refresh(Refresh.WaitFor)
            ));
            log.debug("Indexed content: {}", contentId);
        } catch (IOException e) {
            throw new BusinessException(
                    ErrorCode.SEARCH_FAILED,
                    "Failed to index contentId=" + contentId + " into index=" + contentIndex,
                    e
            );
        }
    }

    public void deleteContent(Long contentId) {
        try {
            esClient.delete(DeleteRequest.of(d -> d
                    .index(contentIndex)
                    .id(String.valueOf(contentId))
                    .refresh(Refresh.WaitFor)
            ));
            log.debug("Deleted content from index: {}", contentId);
        } catch (IOException e) {
            throw new BusinessException(
                    ErrorCode.SEARCH_FAILED,
                    "Failed to delete contentId=" + contentId + " from index=" + contentIndex,
                    e
            );
        }
    }

    /** 색인에 있는 발행 문서 수. 기동 시 DB 발행 수와 비교해 누락 색인을 감지한다. */
    public long countPublishedDocuments() {
        try {
            return esClient.count(CountRequest.of(c -> c
                    .index(contentIndex)
                    .query(q -> q.term(t -> t.field(STATUS_FIELD).value(STATUS_PUBLISHED))))).count();
        } catch (IOException e) {
            throw new BusinessException(
                    ErrorCode.SEARCH_FAILED,
                    "Failed to count documents in index=" + contentIndex,
                    e
            );
        }
    }

    /** 운영/로컬 수동 복구용: 콘텐츠 인덱스를 삭제 후 동일 매핑으로 재생성한다. */
    public void recreateContentIndex() {
        try {
            boolean exists = esClient.indices()
                    .exists(ExistsRequest.of(e -> e.index(contentIndex)))
                    .value();
            if (exists) {
                esClient.indices().delete(DeleteIndexRequest.of(d -> d.index(contentIndex)));
                log.info("Deleted Elasticsearch index for recreate: {}", contentIndex);
            }
            createContentIndexIfAbsent();
        } catch (IOException e) {
            throw new BusinessException(
                    ErrorCode.SEARCH_FAILED,
                    "Failed to recreate Elasticsearch index=" + contentIndex,
                    e
            );
        }
    }

    public SearchResultResponse<Map<String, Object>> searchContent(String query, int page, int size) {
        String normalized = query != null ? query.trim() : "";
        if (normalized.isEmpty()) {
            return SearchResultResponse.of(0L, page, size, List.of());
        }
        if (normalized.length() > MAX_QUERY_LENGTH) {
            normalized = normalized.substring(0, MAX_QUERY_LENGTH);
        }
        int searchOffset = page * size;
        if (searchOffset > MAX_FROM) {
            return SearchResultResponse.of(0L, page, size, List.of());
        }
        final String searchQuery = normalized;
        try {
            @SuppressWarnings("unchecked")
            SearchResponse<Map<String, Object>> response = esClient.search(
                    buildSearchRequest(contentIndex, searchQuery, searchOffset, size, LocalDateTime.now()),
                    (Class<Map<String, Object>>) (Class<?>) Map.class
            );

            List<Map<String, Object>> items = response.hits().hits().stream()
                    .map(hit -> {
                        Map<String, Object> map = new HashMap<>();
                        if (hit.source() != null) {
                            map.putAll(hit.source());
                        }
                        if (hit.id() != null) {
                            try {
                                map.put("id", Long.parseLong(hit.id()));
                            } catch (NumberFormatException ignored) {
                                map.put("id", hit.id());
                            }
                        }
                        return map;
                    })
                    .toList();
            co.elastic.clients.elasticsearch.core.search.TotalHits totalHits = response.hits().total();
            long total = totalHits != null ? totalHits.value() : 0L;
            return SearchResultResponse.of(total, page, size, items);
        } catch (IOException e) {
            throw new BusinessException(
                    ErrorCode.SEARCH_FAILED,
                    "Search failed for query='" + searchQuery + "', index=" + contentIndex + ", page=" + page + ", size=" + size,
                    e
            );
        }
    }

    /**
     * 검색 요청을 만든다. 만료 콘텐츠는 색인에 남아 있어도 제외한다:
     * expiresAt이 없거나(무기한) {@code now}보다 뒤인 문서만 통과한다.
     * <p>expiresAt은 DB TIMESTAMPTZ를 로컬 시각(LocalDateTime)으로 읽은 값이라
     * ES의 {@code now}(UTC) 대신 같은 기준의 로컬 시각을 비교값으로 넘긴다.
     * 문서·비교값 모두 시간대 없는 ISO 시각이라 ES 안에서는 일관되게 비교된다.</p>
     */
    static SearchRequest buildSearchRequest(String index, String searchQuery, int offset, int size,
                                            LocalDateTime now) {
        String nowText = now.toString();
        return SearchRequest.of(s -> s
                .index(index)
                .from(offset)
                .size(size)
                .query(q -> q
                        .bool(b -> b
                                .should(m -> m.multiMatch(mm -> mm
                                        .query(searchQuery)
                                        .fields("title^3", "contentText^2", "body", "slug")
                                ))
                                .should(m -> m.multiMatch(mm -> mm
                                        .query(searchQuery)
                                        .type(TextQueryType.PhrasePrefix)
                                        .fields("title^4", "contentText^3", "body")
                                ))
                                .minimumShouldMatch("1")
                                .filter(f -> f.term(t -> t.field(STATUS_FIELD).value(STATUS_PUBLISHED)))
                                .filter(f -> f.bool(nb -> nb
                                        .should(sh -> sh.bool(mn -> mn
                                                .mustNot(e -> e.exists(ex -> ex.field(EXPIRES_AT_FIELD)))))
                                        .should(sh -> sh.range(r -> r
                                                .date(d -> d.field(EXPIRES_AT_FIELD).gt(nowText))))
                                        .minimumShouldMatch("1")))
                        )
                ));
    }
}
