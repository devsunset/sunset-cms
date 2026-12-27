package com.sunset.cms.author.system.user.dto.response;

import java.time.OffsetDateTime;
import lombok.Getter;
import lombok.Setter;

/**
 * AdminUserListItemResponse 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public class AdminUserListItemResponse {

    private String userId;
    private String email;
    private String accountStatus;
    private String roleName;
    private String username;
    private Long departmentId;
    private String departmentCode;
    private String departmentName;
    private String phone;
    private OffsetDateTime lastLoginAt;
    private OffsetDateTime validFrom;
    private OffsetDateTime validUntil;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;

    /** 목록 조회 시 SELECT에서 계산한 표시 번호(ROW_NUMBER 등). DB 컬럼 아님. */
    private Long listNo;
}
