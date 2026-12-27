package com.sunset.cms.author.system.user.dto.response;

import com.sunset.cms.author.system.user.dto.AdminUserGroupMembershipDto;
import java.time.OffsetDateTime;
import java.util.List;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.Setter;

/**
 * AdminUserDetailResponse 클래스.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@Getter
@Setter
public class AdminUserDetailResponse {

    private String userId;
    private String email;
    private String accountStatus;
    /** cms_role.role_id (SUPER_ADMIN 등) */
    private String roleId;
    /** cms_role.label (표시명) */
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

    @Setter(AccessLevel.NONE)
    private List<AdminUserGroupMembershipDto> groups = List.of();

    public void setGroups(List<AdminUserGroupMembershipDto> groups) {
        this.groups = groups != null ? groups : List.of();
    }
}
