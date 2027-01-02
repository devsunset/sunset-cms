package com.sunset.cms.worker.processing.deploy.service;

import co.elastic.clients.elasticsearch.ElasticsearchClient;
import co.elastic.clients.elasticsearch._types.ElasticsearchException;
import co.elastic.clients.elasticsearch._types.Refresh;
import co.elastic.clients.elasticsearch.core.DeleteRequest;
import co.elastic.clients.elasticsearch.core.IndexRequest;
import co.elastic.clients.elasticsearch.indices.CreateIndexRequest;
import co.elastic.clients.elasticsearch.indices.ExistsRequest;
import co.elastic.clients.elasticsearch.indices.PutMappingRequest;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.lang.reflect.Array;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * 콘텐츠 공개 검색용 Elasticsearch 인덱스 유지보수 및 문서 색인/삭제.
 *
 * <p>기동 시 인덱스가 없으면 매핑을 포함해 생성한다(실패 시 WARN).</p>
 *
 * <p>{@link com.sunset.cms.worker.processing.deploy.ContentDeployProcessor} 가 발행 후처리 이벤트 처리 중
 * {@link #buildContentDocument}, {@link #indexContent}, {@link #deleteContent} 를 호출한다.
 * {@link #indexContent}/{@link #deleteContent} 의 I/O 오류는 {@link BusinessException}({@link ErrorCode#SEARCH_FAILED}) 으로 올라가며,
 * 프로세서는 해당 발행 후처리 큐 행을 완료 처리하지 않고 재시도한다.</p>
 *
 * <p>설정 키: {@code elasticsearch.content-index}(기본 {@code cms_content}).
 * 클라이언트 빈: {@code com.sunset.cms.worker.config.WorkerElasticsearchConfiguration}.</p>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ContentElasticsearchIndexService {
    private static final int MAX_EXTRACTED_TEXT_LENGTH = 20000;
    private static final String STANDARD_ANALYZER = "standard";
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

    /** 색인 이름. */
    @Value("${elasticsearch.content-index:cms_content}")
    private String contentIndex;

    @Value("${cms.search.engine:${CMS_SEARCH_ENGINE:elasticsearch}}")
    private String searchEngine;

    private boolean postgresSearch() {
        return "postgres".equalsIgnoreCase(searchEngine)
                || "postgresql".equalsIgnoreCase(searchEngine);
    }

    private final ElasticsearchClient esClient;
    private final ObjectMapper objectMapper;

    /**
     * 애플리케이션 기동 후 인덱스 존재 여부를 확인하고, 없으면 생성을 시도한다. 실패 시 WARN 만 남긴다.
     */
    @PostConstruct
    public void ensureIndexExists() {
        if (postgresSearch()) {
            return;
        }
        try {
            boolean exists = esClient.indices()
                    .exists(ExistsRequest.of(e -> e.index(contentIndex)))
                    .value();

            if (!exists) {
                createContentIndexIfAbsent();
            } else {
                // 기존 인덱스에도 expiresAt 매핑을 추가한다(추가 전용).
                // 기존 문서 값은 재색인 전까지 비어 있어 검색 만료 필터를 통과하므로,
                // 배포 후 검색 관리에서 재색인을 한 번 실행해야 기존 만료 문서까지 제외된다.
                esClient.indices().putMapping(PutMappingRequest.of(m -> m
                        .index(contentIndex)
                        .properties(EXPIRES_AT_FIELD, p -> p.date(d -> d))
                        .properties(BODY_FORMAT_FIELD, p -> p.keyword(k -> k))));
            }
        } catch (IOException e) {
            log.warn("Could not ensure Elasticsearch index exists: {}", contentIndex, e);
        }
    }

    /**
     * 인덱스를 생성한다. 이미 존재하면(idempotent) 로그만 남긴다.
     *
     * @throws IOException ES 통신 오류
     */
    private void createContentIndexIfAbsent() throws IOException {
        try {
            esClient.indices().create(CreateIndexRequest.of(c -> c
                    .index(contentIndex)
                    .mappings(m -> m
                            .properties("title", p -> p.text(t -> t.analyzer(STANDARD_ANALYZER)))
                            .properties("slug", p -> p.keyword(k -> k))
                            .properties("body", p -> p.text(t -> t.analyzer(STANDARD_ANALYZER)))
                            .properties("contentText", p -> p.text(t -> t.analyzer(STANDARD_ANALYZER)))
                            .properties("status", p -> p.keyword(k -> k))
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

    /**
     * ES 가 "이미 존재" 예외를 반환했는지 판별한다.
     */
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
     * 발행 콘텐츠 DTO 를 ES 에 넣을 문서 맵으로 변환한다.
     *
     * @param content 마스터/리비전 조회 결과
     * @return ES {@code _source} 에 해당하는 필드 맵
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
        doc.put("status", content.serviceStatus());
        doc.put("authorId", content.authorId());
        if (content.createdAt() != null) {
            doc.put("createdAt", content.createdAt());
        }
        if (content.expiresAt() != null) {
            doc.put(EXPIRES_AT_FIELD, content.expiresAt());
        }
        return doc;
    }

    /**
     * 문서를 색인한다. 문서 ID 는 콘텐츠 ID 문자열.
     *
     * @param contentId 콘텐츠 PK
     * @param document {@link #buildContentDocument} 등으로 만든 맵
     * @throws BusinessException {@link ErrorCode#SEARCH_FAILED} 래핑 IOException
     */
    public void indexContent(Long contentId, Map<String, Object> document) {
        if (postgresSearch()) {
            return;
        }
        try {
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

    /**
     * 콘텐츠 ID 에 해당하는 ES 문서를 삭제한다.
     *
     * @param contentId 콘텐츠 PK
     * @throws BusinessException {@link ErrorCode#SEARCH_FAILED} 래핑 IOException
     */
    public void deleteContent(Long contentId) {
        if (postgresSearch()) {
            return;
        }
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
}
