package com.sunset.cms.publish.search.dto.response;

import java.util.Map;

/**
 * 검색 결과 한 건의 응답이다.
 *
 * Elasticsearch 문서 필드를 고정된 응답 형태로 변환한다.
 * 문서에 없는 필드는 null로 내려가며, 기존 Map 응답의 필드명을 유지한다.
 */
public record SearchHitResponse(
        Object id,
        String title,
        String slug,
        String body,
        String contentText,
        String status,
        String authorId,
        Object createdAt) {

    /** 검색 문서 Map을 응답으로 변환한다. */
    public static SearchHitResponse from(Map<String, Object> document) {
        if (document == null) {
            return null;
        }
        return new SearchHitResponse(
                document.get("id"),
                asString(document.get("title")),
                asString(document.get("slug")),
                asString(document.get("body")),
                asString(document.get("contentText")),
                asString(document.get("status")),
                asString(document.get("authorId")),
                document.get("createdAt"));
    }

    private static String asString(Object value) {
        return value == null ? null : String.valueOf(value);
    }
}
