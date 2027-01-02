package com.sunset.cms.author.system.identity.controller;

import com.sunset.cms.author.system.identity.dto.request.IdentityConfigUpdateRequest;
import com.sunset.cms.author.system.identity.dto.request.IdentityConnectionTestRequest;
import com.sunset.cms.author.system.identity.dto.response.IdentityConfigResponse;
import com.sunset.cms.author.system.identity.dto.response.IdentityConnectionTestResponse;
import com.sunset.cms.author.system.identity.dto.response.ScimTokenResponse;
import com.sunset.cms.author.system.identity.service.IdentityConfigService;
import com.sunset.cms.author.system.identity.service.OidcSsoService;
import com.sunset.cms.common.dto.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * SSO·SCIM 설정 API. 메뉴(SSO·SCIM 설정)와 같은 SYSTEM_IDENTITY 권한 코드를 쓰며
 * 조회는 READ, 저장·토큰 발급은 UPDATE가 필요하다.
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/admin/system/identity")
@Tag(name = "Identity", description = "SSO·SCIM 설정 API")
public class IdentityAdminController {

    private final IdentityConfigService identityConfigService;
    private final OidcSsoService oidcSsoService;

    @Operation(summary = "SSO·SCIM 설정 조회", description = "비밀값은 설정 여부만 반환한다.")
    @GetMapping
    @PreAuthorize("@perm.has('SYSTEM_IDENTITY','READ')")
    public ResponseEntity<ApiResponse<IdentityConfigResponse>> getConfig(HttpServletRequest request) {
        return ResponseEntity.ok(
                ApiResponse.ok(identityConfigService.getConfig(oidcSsoService.redirectUri(request))));
    }

    @Operation(summary = "SSO·SCIM 설정 저장", description = "켜는 경우 필수값을 검증하고 비밀값은 암호화해 저장한다.")
    @PutMapping
    @PreAuthorize("@perm.has('SYSTEM_IDENTITY','UPDATE')")
    public ResponseEntity<ApiResponse<IdentityConfigResponse>> updateConfig(
            @Valid @RequestBody IdentityConfigUpdateRequest body,
            HttpServletRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(
                ApiResponse.ok(
                        identityConfigService.updateConfig(
                                body, oidcSsoService.redirectUri(request), authentication),
                        "SSO·SCIM 설정이 저장됐습니다."));
    }

    @Operation(
            summary = "SSO 연결 테스트",
            description = "입력한 issuer(비우면 저장값)의 OIDC 디스커버리 문서를 실제로 조회해 도달성·issuer 일치·"
                    + "필수 엔드포인트·응답 시간을 항목별로 반환한다. 실제 로그인까지 보장하지 않으며"
                    + " 내부 주소는 안전을 위해 조회하지 않는다. 외부 요청을 유발하므로 UPDATE 권한이 필요하다.")
    @PostMapping("/connection-test")
    @PreAuthorize("@perm.has('SYSTEM_IDENTITY','UPDATE')")
    public ResponseEntity<ApiResponse<IdentityConnectionTestResponse>> testConnection(
            @Valid @RequestBody(required = false) IdentityConnectionTestRequest body) {
        return ResponseEntity.ok(ApiResponse.ok(identityConfigService.testConnection(body)));
    }

    @Operation(summary = "SCIM 토큰 발급", description = "원문 토큰은 이 응답에서 한 번만 확인할 수 있다. 재발급 시 기존 토큰은 무효가 된다.")
    @PostMapping("/scim-token")
    @PreAuthorize("@perm.has('SYSTEM_IDENTITY','UPDATE')")
    public ResponseEntity<ApiResponse<ScimTokenResponse>> issueScimToken(Authentication authentication) {
        return ResponseEntity.ok(
                ApiResponse.ok(
                        identityConfigService.issueScimToken(authentication),
                        "SCIM 토큰이 발급됐습니다. 지금 복사해 IdP에 등록하세요."));
    }
}
