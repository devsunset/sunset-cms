package com.sunset.cms.author.system.user.dto.params;

import java.time.OffsetDateTime;
import lombok.Getter;
import lombok.Setter;

/**
 * AdminUserUpdateParams 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public class AdminUserUpdateParams {

    /** Current login id — WHERE {@code cms_user.userid} */
    private String loginId;
    private String updatedBy;
    /** 로그인 ID 변경 값 — DB {@code cms_user.userid} */
    private String userId;
    private Boolean emailTouched;
    private String email;
    private String accountStatus;
    private String roleId;
    private Boolean usernameTouched;
    /** 표시명 — DB {@code cms_user.username} */
    private String username;
    private Boolean departmentIdTouched;
    private Long departmentId;
    private Boolean phoneTouched;
    private String phone;
    private OffsetDateTime validFrom;
    private OffsetDateTime validUntil;

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    
}
