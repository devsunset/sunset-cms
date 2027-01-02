package com.sunset.cms.author.system.identity.controller;

import com.sunset.cms.author.auth.dto.response.LoginResponse;
import com.sunset.cms.author.system.identity.dto.request.SsoTicketExchangeRequest;
import com.sunset.cms.author.system.identity.dto.response.SsoStatusResponse;
import com.sunset.cms.author.system.identity.service.OidcSsoService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import java.net.URI;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * OIDC SSO 로그인 진입점. 설정이 꺼져 있으면 상태 조회 외에는 모두 거부된다.
 * 콜백 성공 시 일회용 티켓을 프론트로 넘기고, 티켓 교환에서 서버 세션을 만든다.
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/auth/sso")
@Tag(name = "Sso", description = "OIDC 싱글사인온 API")
public class SsoController {

    private final OidcSsoService oidcSsoService;
    private final SecurityContextRepository securityContextRepository =
            new HttpSessionSecurityContextRepository();

    @Operation(summary = "SSO 사용 여부 조회", description = "로그인 화면 버튼 표시 판단용 공개 응답이다.")
    @GetMapping("/status")
    public ResponseEntity<ApiResponse<SsoStatusResponse>> status() {
        return ResponseEntity.ok(ApiResponse.ok(oidcSsoService.status()));
    }

    @Operation(summary = "SSO 로그인 시작", description = "IdP 인가 화면으로 리다이렉트한다.")
    @GetMapping("/login")
    public ResponseEntity<Void> login(HttpServletRequest request) {
        String authorizationUrl = oidcSsoService.startLogin(request);
        return ResponseEntity.status(HttpStatus.FOUND).location(URI.create(authorizationUrl)).build();
    }

    @Operation(summary = "SSO 콜백", description = "인가 코드를 검증하고 프론트 로그인 완료 화면으로 리다이렉트한다.")
    @GetMapping("/callback")
    public ResponseEntity<Void> callback(
            HttpServletRequest request,
            @RequestParam(required = false) String code,
            @RequestParam(required = false) String state,
            @RequestParam(required = false) String error) {
        try {
            String redirect = oidcSsoService.handleCallback(request, code, state, error);
            return ResponseEntity.status(HttpStatus.FOUND).location(URI.create(redirect)).build();
        } catch (BusinessException e) {
            String redirect = oidcSsoService.failureRedirectUrl(e.getMessage());
            return ResponseEntity.status(HttpStatus.FOUND).location(URI.create(redirect)).build();
        }
    }

    @Operation(summary = "SSO 티켓 교환", description = "일회용 티켓을 서버 세션으로 교환한다(프론트 BFF 전용).")
    @PostMapping("/exchange")
    public ResponseEntity<ApiResponse<LoginResponse>> exchange(
            @Valid @RequestBody SsoTicketExchangeRequest body,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        try {
            Authentication authentication = oidcSsoService.exchangeTicket(body.ticket());
            HttpSession existingSession = httpRequest.getSession(false);
            if (existingSession != null) {
                httpRequest.changeSessionId();
            }
            SecurityContext context = SecurityContextHolder.createEmptyContext();
            context.setAuthentication(authentication);
            SecurityContextHolder.setContext(context);
            securityContextRepository.saveContext(context, httpRequest, httpResponse);
            UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
            return ResponseEntity.ok(
                    ApiResponse.ok(
                            new LoginResponse(
                                    principal.userId(),
                                    principal.displayName(),
                                    principal.role(),
                                    principal.roleId(),
                                    principal.mustChangePassword()),
                            "SSO 로그인 성공"));
        } catch (BusinessException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(ApiResponse.error(ErrorCode.UNAUTHORIZED.name(), e.getMessage()));
        }
    }
}
