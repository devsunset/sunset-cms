package com.sunset.cms.worker.processing.citation.dto.response;

/**
 * ActiveQueryInternalResponse 레코드.
 *
 * 매퍼 조회 결과를 담는 내부 응답이다. API 응답으로 직접 노출하지 않는다.
 */
public record ActiveQueryInternalResponse(Long id, String engine, String queryText, Long contentId) {
}
