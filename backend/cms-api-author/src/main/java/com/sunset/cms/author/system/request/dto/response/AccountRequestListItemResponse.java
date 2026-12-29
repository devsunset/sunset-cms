package com.sunset.cms.author.system.request.dto.response;

import com.sunset.cms.author.system.request.dto.row.AccountRequestListItemRow;

import java.util.List;

import java.time.OffsetDateTime;

/**
 * AccountRequestListItemResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AccountRequestListItemResponse(
        Long id,
        String status,
        String statusDisplayLabel,
        String requestedUserid,
        String username,
        String email,
        String phone,
        String reason,
        OffsetDateTime createdAt,
        OffsetDateTime processedAt,
        String processedByUserid) {
    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static AccountRequestListItemResponse from(AccountRequestListItemRow row) {
        return row == null ? null : new AccountRequestListItemResponse(row.id(), row.status(), row.statusDisplayLabel(), row.requestedUserid(), row.username(), row.email(), row.phone(), row.reason(), row.createdAt(), row.processedAt(), row.processedByUserid());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<AccountRequestListItemResponse> fromList(List<AccountRequestListItemRow> rows) {
        return rows == null ? List.of() : rows.stream().map(AccountRequestListItemResponse::from).toList();
    }

}
