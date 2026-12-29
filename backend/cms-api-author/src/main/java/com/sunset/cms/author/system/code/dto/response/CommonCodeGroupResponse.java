package com.sunset.cms.author.system.code.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import com.sunset.cms.author.system.code.dto.row.CommonCodeGroupRow;

/**
 * CommonCodeGroupResponse 레코드.
 *
 * 매퍼 조회 행(CommonCodeGroupRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record CommonCodeGroupResponse(
        Long id,
        String groupKey,
        String groupName,
        String description,
        String codeDivision,
        Boolean systemOnly,
        Boolean enabled,
        Integer sortOrder,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static CommonCodeGroupResponse from(CommonCodeGroupRow row) {
        return row == null ? null : new CommonCodeGroupResponse(row.id(), row.groupKey(), row.groupName(), row.description(), row.codeDivision(), row.systemOnly(), row.enabled(), row.sortOrder(), row.createdAt(), row.updatedAt());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<CommonCodeGroupResponse> fromList(List<CommonCodeGroupRow> rows) {
        return rows == null ? List.of() : rows.stream().map(CommonCodeGroupResponse::from).toList();
    }
}
