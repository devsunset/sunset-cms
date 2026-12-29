package com.sunset.cms.author.auth.controller;

import com.sunset.cms.author.auth.dto.request.LoginRequest;
import com.sunset.cms.author.auth.dto.response.LoginResponse;
import com.sunset.cms.author.auth.exception.AccountLockedAuthenticationException;
import com.sunset.cms.author.auth.service.AuthService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.auth.DuplicateLoginPreventionProperties;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;

/**
 * AuthController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */
@Tag(name = "Auth", description = "인증 API")
@RestController
@RequestMapping("/api/auth")
@Validated
@RequiredArgsConstructor
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final AuthService authService;
    private final DuplicateLoginPreventionProperties duplicateLoginPreventionProperties;
    private final SecurityContextRepository securityContextRepository = new HttpSessionSecurityContextRepository();

    @Operation(summary = "로그인", description = "사용자 인증 후 서버 세션 생성(Spring Session)")
    @PostMapping("/login")
    public ResponseEntity<ApiResponse<LoginResponse>> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        try {
            boolean force = Boolean.TRUE.equals(request.force());
            Authentication auth = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.userId(), request.password()));

            if (duplicateLoginPreventionProperties.isEnabled()) {
                // 인증 성공 이후에만 활성 세션 여부를 노출/처리(계정 존재 추측 방지)
                int activeSessions = authService.countActiveSessionsByUsername(request.userId());
                if (activeSessions > 0 && !force) {
                    SecurityContextHolder.clearContext();
                    return ResponseEntity.status(HttpStatus.CONFLICT).body(ApiResponse.error(
                            "SESSION_ALREADY_ACTIVE",
                            "이미 로그인된 세션이 있습니다.\n기존 로그인 세션을 종료하고 로그인하시겠습니까?"
                    ));
                }
                if (activeSessions > 0 && force) {
                    authService.invalidateAllSessionsByUsername(request.userId());
                }
            }

            // 세션 고정 방지: 로그인 전 세션이 있으면 ID를 회전한다.
            HttpSession existingSession = httpRequest.getSession(false);
            if (existingSession != null) {
                httpRequest.changeSessionId();
            }
            SecurityContext context = SecurityContextHolder.createEmptyContext();
            context.setAuthentication(auth);
            SecurityContextHolder.setContext(context);
            securityContextRepository.saveContext(context, httpRequest, httpResponse);

            UserPrincipal principal = (UserPrincipal) auth.getPrincipal();
            LoginResponse body = new LoginResponse(
                    principal.userId(),
                    principal.displayName(),
                    principal.role(),
                    principal.roleId(),
                    principal.mustChangePassword());
            return ResponseEntity.ok(ApiResponse.ok(body, "로그인 성공"));
        } catch (AccountLockedAuthenticationException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(
                    ApiResponse.error(ErrorCode.ACCOUNT_LOCKED.name(), e.getMessage()));
        } catch (LockedException e) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).body(
                    ApiResponse.error(ErrorCode.TOO_MANY_LOGIN_ATTEMPTS.name(), e.getMessage()));
        } catch (AuthenticationException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(
                    ApiResponse.error(ErrorCode.INVALID_CREDENTIALS.name(), "잘못된 인증 정보입니다."));
        }
    }

    @Operation(summary = "로그인 충돌 사전 점검", description = "자격 증명 검증 후 활성 세션 존재 여부만 확인(세션 생성 없음)")
    @PostMapping("/login/probe")
    public ResponseEntity<ApiResponse<Void>> probeLoginConflict(@Valid @RequestBody LoginRequest request) {
        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.userId(), request.password()));

            if (duplicateLoginPreventionProperties.isEnabled()) {
                // 인증 성공 이후에만 활성 세션 여부를 노출(계정 존재 추측 방지)
                int activeSessions = authService.countActiveSessionsByUsername(request.userId());
                if (activeSessions > 0) {
                    SecurityContextHolder.clearContext();
                    return ResponseEntity.status(HttpStatus.CONFLICT).body(ApiResponse.error(
                            "SESSION_ALREADY_ACTIVE",
                            "이미 로그인된 세션이 있습니다.\n기존 로그인 세션을 종료하고 로그인하시겠습니까?"
                    ));
                }
            }
            SecurityContextHolder.clearContext();
            return ResponseEntity.ok(ApiResponse.ok());
        } catch (AccountLockedAuthenticationException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(
                    ApiResponse.error(ErrorCode.ACCOUNT_LOCKED.name(), e.getMessage()));
        } catch (LockedException e) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).body(
                    ApiResponse.error(ErrorCode.TOO_MANY_LOGIN_ATTEMPTS.name(), e.getMessage()));
        } catch (AuthenticationException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(
                    ApiResponse.error(ErrorCode.INVALID_CREDENTIALS.name(), "잘못된 인증 정보입니다."));
        }
    }

    @Operation(summary = "로그아웃", description = "HTTP 세션 무효화(Spring Session 저장소에서 제거)")
    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<Void>> logout(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        ApiResponse<Void> body = ApiResponse.ok();
        return ResponseEntity.ok(body);
    }
}
