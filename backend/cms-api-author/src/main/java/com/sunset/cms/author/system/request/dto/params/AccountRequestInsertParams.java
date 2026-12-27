package com.sunset.cms.author.system.request.dto.params;

import java.time.OffsetDateTime;
import lombok.Getter;
import lombok.Setter;

/**
 * AccountRequestInsertParams 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public class AccountRequestInsertParams {

    private Long id;
    private String status;
    private String requestedUserid;
    private String username;
    private String email;
    private String phone;
    private String reason;
    private String requestedRoleId;
    private Long departmentId;
    private OffsetDateTime validFrom;
    private OffsetDateTime validUntil;
    private String requestedGroupMembershipJson;

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    
}
