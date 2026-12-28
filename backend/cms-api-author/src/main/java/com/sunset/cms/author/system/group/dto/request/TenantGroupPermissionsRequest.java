package com.sunset.cms.author.system.group.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * TenantGroupPermissionsRequest 레코드.
 *
 * 그룹 추가 권한 전체 교체 요청이다. 빈 목록이면 그룹 권한을 모두 해제한다.
 * 같은 리소스에 조회(READ) 없이 다른 액션만 있으면 서버가 READ를 함께
 * 부여한다(메뉴 진입·목록 조회 없이 수정만 되는 반쪽 권한 방지).
 */
public record TenantGroupPermissionsRequest(
        @NotNull @Size(max = 300) List<@Valid PermissionItem> permissions) {

    /** 리소스·액션 한 건. 카탈로그에 있는 조합만 허용된다. */
    public record PermissionItem(
            @NotBlank @Size(max = 64) String resourceCode,
            @NotBlank @Size(max = 32) String action) {
    }
}
