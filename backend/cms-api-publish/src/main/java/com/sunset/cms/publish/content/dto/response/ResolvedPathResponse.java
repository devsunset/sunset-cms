package com.sunset.cms.publish.content.dto.response;

import com.sunset.cms.common.dto.response.ContentResponse;

import java.util.Map;
/**
 * ResolvedPathResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record ResolvedPathResponse(
        String nodeName,
        Map<String, Object> nodeNameI18n,
        String path,
        String nodeRole,
        String bindingType,
        String bindingRef,
        Map<String, Object> bindingParams,
        ContentResponse content
) {
}
