package com.sunset.cms.publish.content.dto.response;

import java.util.Map;
/**
 * SiteTreeNodeResponse 레코드.
 *
 * 공개 사이트 메뉴 트리 응답이다. 프론트가 parentId로 계층을 조립한다.
 */

public record SiteTreeNodeResponse(
        Long id,
        Long parentId,
        String name,
        String path,
        String nodeRole,
        String bindingType,
        String bindingRef,
        Integer sortOrder,
        Map<String, Object> nameI18n
) {
}
