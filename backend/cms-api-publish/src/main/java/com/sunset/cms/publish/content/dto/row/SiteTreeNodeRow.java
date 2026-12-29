package com.sunset.cms.publish.content.dto.row;

import java.util.Map;
/**
 * SiteTreeNodeRow 레코드.
 *
 * 공개 사이트 메뉴 트리(메가메뉴·LNB·사이트맵) 구성용 노드 조회 모델이다.
 */

public record SiteTreeNodeRow(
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
