package com.sunset.cms.author.system.code.dto.response;

import java.util.List;
import com.sunset.cms.author.system.code.dto.row.CommonCodeTreeRow;

/**
 * CommonCodeTreeResponse 레코드.
 *
 * 매퍼 조회 행(CommonCodeTreeRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record CommonCodeTreeResponse(
        Long id,
        Long groupId,
        Long parentId,
        String code,
        String name,
        Boolean enabled,
        Integer sortOrder,
        Integer depth) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static CommonCodeTreeResponse from(CommonCodeTreeRow row) {
        return row == null ? null : new CommonCodeTreeResponse(row.id(), row.groupId(), row.parentId(), row.code(), row.name(), row.enabled(), row.sortOrder(), row.depth());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<CommonCodeTreeResponse> fromList(List<CommonCodeTreeRow> rows) {
        return rows == null ? List.of() : rows.stream().map(CommonCodeTreeResponse::from).toList();
    }
}
