package com.sunset.cms.author.system.rbac.controller;

import com.sunset.cms.author.system.rbac.dto.response.RbacSessionResponse;
import com.sunset.cms.author.system.rbac.security.PermBean;
import com.sunset.cms.author.system.rbac.service.RbacPermissionService;
import com.sunset.cms.common.dto.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
/**
 * RbacSessionController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "RBAC", description = "세션 기준 메뉴·권한 조회")
@RestController
@RequestMapping("/api/admin/system/rbac")
public class RbacSessionController {

    private final RbacPermissionService rbacPermissionService;
    private final PermBean permBean;

    public RbacSessionController(RbacPermissionService rbacPermissionService, PermBean permBean) {
        this.rbacPermissionService = rbacPermissionService;
        this.permBean = permBean;
    }

    @Operation(summary = "현재 사용자 RBAC 세션", description = "허용 메뉴 목록 및 resource:action 권한 키")
    @GetMapping("/session")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<RbacSessionResponse>> session(Authentication authentication) {
        return ResponseEntity.ok(
                ApiResponse.ok(rbacPermissionService.resolveSession(authentication, permBean.isSuperAdmin())));
    }
}
