package com.sunset.cms.author.system.request.dto.request;

import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;
import lombok.Getter;
import lombok.Setter;

/**
 * AccountRequestApproveRequest 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public class AccountRequestApproveRequest {

    @Size(max = 50)
    private String roleId;

    private Long departmentId;

    private List<Long> groupIds;

    private Long defaultGroupId;

    private OffsetDateTime validFrom;

    private OffsetDateTime validUntil;

    

    

    

    

    

    

    

    

    

    

    

    
}
