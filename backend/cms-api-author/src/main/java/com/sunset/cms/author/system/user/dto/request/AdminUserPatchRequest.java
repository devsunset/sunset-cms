package com.sunset.cms.author.system.user.dto.request;

import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;
import lombok.Getter;
import lombok.Setter;

/**
 * AdminUserPatchRequest 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public class AdminUserPatchRequest {

    @Size(max = 50)
    private String userId;

    @Size(max = 255)
    private String email;

    @Size(max = 20)
    private String accountStatus;

    @Size(max = 50)
    private String roleId;

    @Size(max = 100)
    private String username;

    private Long departmentId;

    @Size(max = 50)
    private String phone;

    private OffsetDateTime validFrom;
    private OffsetDateTime validUntil;
    private List<Long> groupIds;
    private Long defaultGroupId;

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    
}
