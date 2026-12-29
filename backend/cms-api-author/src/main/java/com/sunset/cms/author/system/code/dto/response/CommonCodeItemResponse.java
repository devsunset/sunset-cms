package com.sunset.cms.author.system.code.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import com.sunset.cms.author.system.code.dto.row.CommonCodeItemRow;

/**
 * CommonCodeItemResponse 레코드.
 *
 * 매퍼 조회 행(CommonCodeItemRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record CommonCodeItemResponse(
        Long id,
        Long groupId,
        Long parentId,
        String code,
        String name,
        String description,
        String attr1,
        String attr2,
        String attr3,
        String attr4,
        String attr5,
        String attr6,
        String attr7,
        String codeDivision,
        Boolean systemOnly,
        Boolean enabled,
        Integer sortOrder,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        Long childCount) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static CommonCodeItemResponse from(CommonCodeItemRow row) {
        return row == null ? null : new CommonCodeItemResponse(row.id(), row.groupId(), row.parentId(), row.code(), row.name(), row.description(), row.attr1(), row.attr2(), row.attr3(), row.attr4(), row.attr5(), row.attr6(), row.attr7(), row.codeDivision(), row.systemOnly(), row.enabled(), row.sortOrder(), row.createdAt(), row.updatedAt(), row.childCount());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<CommonCodeItemResponse> fromList(List<CommonCodeItemRow> rows) {
        return rows == null ? List.of() : rows.stream().map(CommonCodeItemResponse::from).toList();
    }
}
