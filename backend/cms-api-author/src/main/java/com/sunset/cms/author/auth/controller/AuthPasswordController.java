package com.sunset.cms.author.auth.controller;

import com.sunset.cms.author.auth.dto.request.ChangePasswordRequest;
import com.sunset.cms.author.auth.service.AuthPasswordChangeService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Auth", description = "인증 API")
@RestController
@RequestMapping("/api/auth")
@Validated
@RequiredArgsConstructor
public class AuthPasswordController {

    private final AuthPasswordChangeService authPasswordChangeService;
    private final SecurityContextRepository securityContextRepository = new HttpSessionSecurityContextRepository();

    @Operation(summary = "비밀번호 변경", description = "현재 비밀번호 확인 후 새 비밀번호로 갱신하고 must_change_password 를 해제한다.")
    @PostMapping("/change-password")
    public ResponseEntity<ApiResponse<Void>> changePassword(
            @Valid @RequestBody ChangePasswordRequest body,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse,
            Authentication authentication) {
        UserPrincipal principal = AuthUtil.requirePrincipal(authentication, UserPrincipal.class);
        String keepSessionId = httpRequest.getSession(false) == null
                ? null : httpRequest.getSession(false).getId();
        authPasswordChangeService.changePassword(
                principal.userId(), body.currentPassword(), body.newPassword(), keepSessionId);

        UserPrincipal updated =
                new UserPrincipal(principal.userId(), principal.displayName(), principal.role(), principal.roleId(), false);
        UsernamePasswordAuthenticationToken newAuth =
                new UsernamePasswordAuthenticationToken(updated, null, authentication.getAuthorities());
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(newAuth);
        SecurityContextHolder.setContext(context);
        securityContextRepository.saveContext(context, httpRequest, httpResponse);

        return ResponseEntity.ok(ApiResponse.ok(null, "비밀번호가 변경되었습니다."));
    }
}
