package com.sunset.cms.author.site.author.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import com.sunset.cms.author.site.author.dto.row.AuthorRow;

/**
 * AuthorResponse 레코드.
 *
 * 매퍼 조회 행(AuthorRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record AuthorResponse(
        Long id,
        String displayName,
        String organization,
        String positionName,
        String bio,
        String profileImageUrl,
        Boolean active,
        Long mappedPostCount,
        OffsetDateTime updatedAt) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static AuthorResponse from(AuthorRow row) {
        return row == null ? null : new AuthorResponse(row.id(), row.displayName(), row.organization(), row.positionName(), row.bio(), row.profileImageUrl(), row.active(), row.mappedPostCount(), row.updatedAt());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<AuthorResponse> fromList(List<AuthorRow> rows) {
        return rows == null ? List.of() : rows.stream().map(AuthorResponse::from).toList();
    }
}
