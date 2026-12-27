package com.sunset.cms.author.system.user.dto.params;

import java.time.OffsetDateTime;
import lombok.Getter;
import lombok.Setter;

/**
 * AdminUserInsertParams 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public class AdminUserInsertParams {

    /** 로그인 ID — DB {@code cms_user.userid} */
    private String userId;
    private String password;
    private String email;
    private String accountStatus;
    private String roleId;
    /** 임시 비밀번호 발급·관리자 지정 등에 따라 저장 시점부터 변경 강제 여부 */
    private boolean mustChangePassword;
    /** 표시명 — DB {@code cms_user.username} */
    private String username;
    private Long departmentId;
    private String phone;
    private OffsetDateTime validFrom;
    private OffsetDateTime validUntil;
    private String createdBy;
    private String updatedBy;

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    
}
