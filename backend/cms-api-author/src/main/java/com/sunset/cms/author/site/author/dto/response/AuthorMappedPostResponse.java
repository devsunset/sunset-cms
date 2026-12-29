package com.sunset.cms.author.site.author.dto.response;

import java.util.List;
import com.sunset.cms.author.site.author.dto.row.AuthorMappedPostRow;

/**
 * AuthorMappedPostResponse 레코드.
 *
 * 매퍼 조회 행(AuthorMappedPostRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record AuthorMappedPostResponse(
        Long postId,
        String postTitle,
        String postStatus) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static AuthorMappedPostResponse from(AuthorMappedPostRow row) {
        return row == null ? null : new AuthorMappedPostResponse(row.postId(), row.postTitle(), row.postStatus());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<AuthorMappedPostResponse> fromList(List<AuthorMappedPostRow> rows) {
        return rows == null ? List.of() : rows.stream().map(AuthorMappedPostResponse::from).toList();
    }
}
