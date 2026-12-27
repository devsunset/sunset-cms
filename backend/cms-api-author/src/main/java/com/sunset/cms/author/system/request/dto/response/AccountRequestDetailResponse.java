package com.sunset.cms.author.system.request.dto.response;

import com.fasterxml.jackson.annotation.JsonIgnore;
import java.time.OffsetDateTime;
import java.util.List;
import lombok.Getter;
import lombok.Setter;

/**
 * AccountRequestDetailResponse 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public class AccountRequestDetailResponse {

    private Long id;
    private String status;
    private String requestedUserid;
    private String username;
    private String email;
    private String phone;
    private String reason;
    private String requestedRoleId;
    /** 역할 표시명(cms_role.label) */
    private String requestedRoleLabel;
    /** 역할 코드(cms_role.role_id) */
    private String requestedRoleName;
    private Long departmentId;
    private OffsetDateTime validFrom;
    private OffsetDateTime validUntil;
    private List<Long> groupIds;
    private Long defaultGroupId;

    /** 매퍼에서만 채움. 응답 JSON에는 포함하지 않음(파싱 후 groupIds/defaultGroupId 로 노출). */
    @JsonIgnore
    private String requestedGroupMembershipJson;

    private String createdUserId;
    private String rejectReason;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    private OffsetDateTime processedAt;
    private String processedBy;
    private String processedByUserid;

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    

    
}
