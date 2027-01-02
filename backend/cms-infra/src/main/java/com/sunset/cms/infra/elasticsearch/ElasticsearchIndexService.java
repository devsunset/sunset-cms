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
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.infra.config.SearchEngineProperties;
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
    private static final String BODY_FORMAT_FIELD = "bodyFormat";
    private static final String BODY_FORMAT_PLAIN_V2 = "plain-v2";

    private final ElasticsearchClient esClient;
    private final ObjectMapper objectMapper;
    private final SearchEngineProperties searchEngine;

    @PostConstruct
    public void ensureIndexExists() {
        if (searchEngine.isPostgres()) {
            // PostgreSQL 검색 설치에서는 Elasticsearch가 없으므로 인덱스 보장을 건너뛴다.
            return;
        }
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
        } catch (IOException | RuntimeException e) {
            // 검색 엔진이 아직 준비되지 않아도 기동을 막지 않는다.
            // 인덱스는 검색 운영의 재색인으로 만들 수 있다.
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
                            .properties(BODY_FORMAT_FIELD, p -> p.keyword(k -> k))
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
                .properties(EXPIRES_AT_FIELD, p -> p.date(d -> d))
                .properties(BODY_FORMAT_FIELD, p -> p.keyword(k -> k))));
    }

    private static boolean isResourceAlreadyExists(ElasticsearchException e) {
        if (e.error() != null && "resource_already_exists_exception".equals(e.error().type())) {
            return true;
        }
        String msg = e.getMessage();
        return msg != null && msg.contains("resource_already_exists_exception");
    }

    /** 블록 데이터에서 본문이 아닌 키(식별자·경로·스타일 등)는 색인 텍스트에서 제외한다. */
    private static final Set<String> NON_TEXT_KEYS = Set.of(
            "id", "type", "href", "url", "src", "websrc", "mobilesrc", "ogimage",
            "webassetid", "mobileassetid", "webstorageuuid", "mobilestorageuuid",
            "webpublishresource", "mobilepublishresource", "align", "variant",
            "tone", "ratio", "gap", "level", "style", "label", "slug", "language",
            "region", "contenttype", "status", "author", "category"
    );

    /**
     * 본문 블록 텍스트만 추출한다. page·seo·geo 같은 메타데이터는
     * 검색 요약에 JSON으로 새지 않도록 색인 텍스트에 넣지 않는다.
     */
    private static String extractContentText(Map<String, Object> metadata) {
        if (metadata == null || metadata.isEmpty()) {
            return "";
        }
        java.util.LinkedHashSet<String> chunks = new java.util.LinkedHashSet<>();
        Object blocks = metadata.get("blocks");
        if (blocks instanceof Iterable<?> iterable) {
            for (Object block : iterable) {
                appendBlockText(block, chunks);
            }
        }
        if (chunks.isEmpty()) {
            for (Map.Entry<String, Object> entry : metadata.entrySet()) {
                String key = entry.getKey();
                if (key != null && PREFERRED_TEXT_KEYS.contains(key.toLowerCase(Locale.ROOT))
                        && entry.getValue() instanceof String text) {
                    appendPlainText(text, chunks);
                }
            }
        }
        if (chunks.isEmpty()) {
            return "";
        }
        String joined = String.join(" ", chunks).replaceAll("\\s+", " ").trim();
        if (joined.length() > MAX_EXTRACTED_TEXT_LENGTH) {
            return joined.substring(0, MAX_EXTRACTED_TEXT_LENGTH);
        }
        return joined;
    }

    private static void appendBlockText(Object value, java.util.Set<String> chunks) {
        if (value instanceof String text) {
            appendPlainText(text, chunks);
            return;
        }
        if (value instanceof Map<?, ?> map) {
            for (Map.Entry<?, ?> entry : map.entrySet()) {
                String key = String.valueOf(entry.getKey()).toLowerCase(Locale.ROOT);
                if (!NON_TEXT_KEYS.contains(key)) {
                    appendBlockText(entry.getValue(), chunks);
                }
            }
            return;
        }
        if (value instanceof Iterable<?> iterable) {
            for (Object nested : iterable) {
                appendBlockText(nested, chunks);
            }
            return;
        }
        if (value != null && value.getClass().isArray()) {
            int length = Array.getLength(value);
            for (int i = 0; i < length; i++) {
                appendBlockText(Array.get(value, i), chunks);
            }
        }
    }

    private static void appendPlainText(String text, java.util.Set<String> chunks) {
        String normalized = text.replaceAll("<[^>]+>", " ")
                .replaceAll("/assets/\\S+", " ")
                .replaceAll("https?://\\S+", " ")
                .replaceAll("\\s+", " ")
                .trim();
        if (!normalized.isEmpty()) {
            chunks.add(normalized);
        }
    }

    /**
     * Builds Elasticsearch index document from ContentResponse.
     * The index fields body/contentText store plain body text only (no metadata JSON).
     */
    public Map<String, Object> buildContentDocument(ContentResponse content) {
        String contentText = extractContentText(content.metadata());
        Map<String, Object> doc = new HashMap<>();
        doc.put("title", content.title());
        if (content.slug() != null) {
            doc.put("slug", content.slug());
        }
        doc.put("body", contentText);
        doc.put("contentText", contentText);
        doc.put(BODY_FORMAT_FIELD, BODY_FORMAT_PLAIN_V2);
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

    /** 본문 텍스트 형식(bodyFormat)이 없는 레거시 문서 수. JSON 메타데이터가 body에 남은 문서다. */
    public long countLegacyBodyDocuments() {
        try {
            return esClient.count(CountRequest.of(c -> c
                    .index(contentIndex)
                    .query(q -> q.bool(b -> b
                            .filter(f -> f.term(t -> t.field(STATUS_FIELD).value(STATUS_PUBLISHED)))
                            .mustNot(m -> m.exists(e -> e.field(BODY_FORMAT_FIELD))))))).count();
        } catch (IOException e) {
            throw new BusinessException(
                    ErrorCode.SEARCH_FAILED,
                    "Failed to count legacy documents in index=" + contentIndex,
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
