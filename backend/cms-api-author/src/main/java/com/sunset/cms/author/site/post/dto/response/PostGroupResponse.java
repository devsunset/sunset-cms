package com.sunset.cms.author.site.post.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import com.sunset.cms.author.site.post.dto.row.PostGroupRow;

/**
 * PostGroupResponse 레코드.
 *
 * 매퍼 조회 행(PostGroupRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record PostGroupResponse(
        Long id,
        String groupCode,
        String groupName,
        String description,
        Integer sortOrder,
        Boolean active,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static PostGroupResponse from(PostGroupRow row) {
        return row == null ? null : new PostGroupResponse(row.id(), row.groupCode(), row.groupName(), row.description(), row.sortOrder(), row.active(), row.createdAt(), row.updatedAt());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<PostGroupResponse> fromList(List<PostGroupRow> rows) {
        return rows == null ? List.of() : rows.stream().map(PostGroupResponse::from).toList();
    }
}
