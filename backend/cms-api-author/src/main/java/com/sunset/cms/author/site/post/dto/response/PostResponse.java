package com.sunset.cms.author.site.post.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import com.sunset.cms.author.site.post.dto.row.PostRow;

/**
 * PostResponse 레코드.
 *
 * 매퍼 조회 행(PostRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record PostResponse(
        Long id,
        Long groupId,
        String groupName,
        String title,
        String bodyHtml,
        String status,
        OffsetDateTime exposeFrom,
        OffsetDateTime exposeTo,
        Long viewCount,
        Boolean active,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static PostResponse from(PostRow row) {
        return row == null ? null : new PostResponse(row.id(), row.groupId(), row.groupName(), row.title(), row.bodyHtml(), row.status(), row.exposeFrom(), row.exposeTo(), row.viewCount(), row.active(), row.createdAt(), row.updatedAt());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<PostResponse> fromList(List<PostRow> rows) {
        return rows == null ? List.of() : rows.stream().map(PostResponse::from).toList();
    }
}
