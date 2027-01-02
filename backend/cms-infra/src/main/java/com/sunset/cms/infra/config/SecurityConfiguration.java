package com.sunset.cms.infra.config;

import com.sunset.cms.infra.audit.AuditRequestContentCachingFilter;
import com.sunset.cms.infra.security.CrlfFilter;
import com.sunset.cms.infra.security.JsonBodyXssFilter;
import com.sunset.cms.infra.security.MustChangePasswordFilter;
import com.sunset.cms.infra.security.UserPrincipalIntegrityFilter;
import com.sunset.cms.infra.security.ApiAwareAccessDeniedHandler;
import com.sunset.cms.infra.security.ApiAwareAuthenticationEntryPoint;
import com.sunset.cms.infra.security.PepperedPasswordEncoder;
import com.sunset.cms.infra.security.PublicWriteRateLimitFilter;
import com.sunset.cms.infra.security.SqlInjectionRequestFilter;
import com.sunset.cms.infra.security.XssParameterFilter;
import jakarta.servlet.DispatcherType;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.context.SecurityContextHolderFilter;
import org.springframework.security.access.hierarchicalroles.RoleHierarchy;
import org.springframework.security.access.hierarchicalroles.RoleHierarchyImpl;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.http.HttpMethod;
import org.springframework.security.web.util.matcher.RegexRequestMatcher;
import org.springframework.security.authentication.BadCredentialsException;

/**
 * Spring Security <b>전역</b> 설정(웹 보안 필터 체인, 메서드 보안, 비밀번호 인코더).
 * <p><b>Author vs Publish:</b> 둘 다 이 설정을 쓰지만, Author는 세션 로그인·관리 API, Publish는 공개 조회 API가 많습니다.
 * {@code cms.security.allow-public-content-read} 등으로 GET 공개 범위를 yml에서 켜고 끕니다.</p>
 * <p><b>필터 순서:</b> 공개 쓰기 rate limit → (감사 본문 캐싱) → CRLF → JSON XSS → 쿼리 XSS → SQLi → (UsernamePassword…). 순서가 바뀌면 방어가 뚫리거나
 * 중복 실행 문제가 생길 수 있어 {@link #registerCustomFilterOrders}로 내부 순서를 고정합니다.</p>
 * <p><b>{@code @PreAuthorize}:</b> 컨트롤러 메서드에 역할·권한을 붙이려면 클래스의 {@code @EnableMethodSecurity}가 필요합니다.
 * {@link #roleHierarchy()}로 “상위 역할이 하위 역할 권한 포함” 규칙을 한 번에 표현합니다.</p>
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfiguration {

    @Value("${cms.security.storage-content-path:/api/storage/content}")
    private String storageContentPath;

    /** Publish 전용: true이면 GET /api/content/contents, /api/search 및 POST /api/content/contents/hits 인증 없이 허용 (발행·검색 공개) */
    @Value("${cms.security.allow-public-content-read:false}")
    private boolean allowPublicContentRead;

    /** Publish 전용: true이면 GET /api/asset/** 인증 없이 허용 (발행 자산 바이트 스트리밍) */
    @Value("${cms.security.allow-public-asset-read:false}")
    private boolean allowPublicAssetRead;

    /** prod에서는 false로 설정하여 Swagger/OpenAPI 경로 접근 차단 권장 */
    @Value("${cms.security.swagger-enabled:true}")
    private boolean swaggerEnabled;

    private final CrlfFilter crlfFilter;
    private final MustChangePasswordFilter mustChangePasswordFilter;
    private final UserPrincipalIntegrityFilter userPrincipalIntegrityFilter;
    private final SqlInjectionRequestFilter sqlInjectionRequestFilter;
    private final JsonBodyXssFilter jsonBodyXssFilter;
    private final XssParameterFilter xssParameterFilter;
    private final PublicWriteRateLimitFilter publicWriteRateLimitFilter;
    private final ObjectProvider<AuditRequestContentCachingFilter> auditRequestContentCachingFilter;

    public SecurityConfiguration(
            CrlfFilter crlfFilter,
            MustChangePasswordFilter mustChangePasswordFilter,
            UserPrincipalIntegrityFilter userPrincipalIntegrityFilter,
            SqlInjectionRequestFilter sqlInjectionRequestFilter,
            JsonBodyXssFilter jsonBodyXssFilter,
            XssParameterFilter xssParameterFilter,
            PublicWriteRateLimitFilter publicWriteRateLimitFilter,
            ObjectProvider<AuditRequestContentCachingFilter> auditRequestContentCachingFilter) {
        this.crlfFilter = crlfFilter;
        this.mustChangePasswordFilter = mustChangePasswordFilter;
        this.userPrincipalIntegrityFilter = userPrincipalIntegrityFilter;
        this.sqlInjectionRequestFilter = sqlInjectionRequestFilter;
        this.jsonBodyXssFilter = jsonBodyXssFilter;
        this.xssParameterFilter = xssParameterFilter;
        this.publicWriteRateLimitFilter = publicWriteRateLimitFilter;
        this.auditRequestContentCachingFilter = auditRequestContentCachingFilter;
    }

    /** RBAC 역할 계층. 상위 역할이 하위 권한 포함. hasRole('VIEWER') 시 상위 역할도 통과. Spring Security 6.3+ 권장 API 사용. */
    @Bean
    public RoleHierarchy roleHierarchy() {
        return RoleHierarchyImpl.fromHierarchy(
                "ROLE_SUPER_ADMIN > ROLE_EDITOR > ROLE_REVIEWER > ROLE_AUTHOR > ROLE_VIEWER"
        );
    }

    /**
     * 커스텀 필터 순서: PublicWriteRateLimit → (Audit) → Crlf → JsonBodyXss → XssParameter → SqlInjection → UsernamePassword.
     * Spring Security 6.2+ 에서 addFilterBefore 사용 시 커스텀 필터에 "registered order" 필요하므로
     * FilterOrderRegistration에 order를 등록한 뒤 addFilterBefore 호출.
     */
    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http,
                                                 ApiAwareAccessDeniedHandler accessDeniedHandler,
                                                 ApiAwareAuthenticationEntryPoint authenticationEntryPoint)
            throws Exception {
        registerCustomFilterOrders(http);
        RegexRequestMatcher loginMatcher = RegexRequestMatcher.regexMatcher("^/api/auth/login$");
        RegexRequestMatcher loginProbeMatcher = RegexRequestMatcher.regexMatcher("^/api/auth/login/probe$");
        RegexRequestMatcher logoutMatcher = RegexRequestMatcher.regexMatcher("^/api/auth/logout$");
        http
                // Author: Spring Session(쿠키) + BFF가 Cookie 헤더 전달. 브라우저 직접 호출 시 CSRF 강화 권장.
                .csrf(csrf -> csrf.disable())
                .cors(Customizer.withDefaults())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
                .headers(headers -> headers
                        .frameOptions(frame -> frame.deny())
                        .contentTypeOptions(Customizer.withDefaults())
                        .referrerPolicy(ref -> ref.policy(org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
                        .contentSecurityPolicy(csp -> csp.policyDirectives(
                                "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; sandbox"))
                        .permissionsPolicyHeader(pp -> pp.policy("camera=(), microphone=(), geolocation=()"))
                )
                .x509(x509 -> x509.x509PrincipalExtractor(cert -> {
                    // 인증서 subject DN에서 CN을 principal로 추출한다(기존 subjectPrincipalRegex와 동일 규칙).
                    String subjectDn = cert.getSubjectX500Principal()
                            .getName(javax.security.auth.x500.X500Principal.RFC2253);
                    java.util.regex.Matcher matcher =
                            java.util.regex.Pattern.compile("CN=(.*?)(?:,|$)").matcher(subjectDn);
                    if (!matcher.find()) {
                        throw new BadCredentialsException(
                                "No matching pattern was found in the subject DN: " + subjectDn);
                    }
                    return matcher.group(1);
                }))
                .authorizeHttpRequests(auth -> auth
                        // sendError(400 등)의 ERROR 디스패치가 /error에서 anyRequest 인증에
                        // 걸리면 공개 엔드포인트의 원래 오류가 401로 가려진다.
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers(loginMatcher, loginProbeMatcher, logoutMatcher, RegexRequestMatcher.regexMatcher("^/actuator/health(/liveness|/readiness)?$"))
                        .permitAll()
                        // SSO(OIDC)는 설정이 꺼져 있으면 서비스가 거부하고, SCIM은 Bearer 토큰을
                        // 서비스가 검증한다. 경로만 열어 두고 인증 판정은 각 서비스가 강제한다.
                        .requestMatchers("/api/auth/sso/**", "/scim/v2/**")
                        .permitAll()
                        .requestMatchers("/swagger-ui/**", "/swagger-ui.html", "/v3/api-docs/**")
                        .access((authenticationSupplier, context) -> new AuthorizationDecision(swaggerEnabled))
                        .requestMatchers("/actuator/prometheus").hasRole("SUPER_ADMIN")
                        // 외부 연동 API는 X-API-Key 헤더 인증을 컨트롤러 서비스가 강제한다.
                        // 키 미설정·불일치는 401이며, 경로만 열어 둔다.
                        // Publish: allow-public-content-read=true 시 GET /api/content/contents·/api/search·POST /api/content/contents/hits 인증 없이 허용
                        .requestMatchers(HttpMethod.GET, "/api/external/v1/contents", "/api/external/v1/contents/**")
                        .permitAll()
                        // 헤드리스 JSON은 HEADLESS_READ 범위 토큰을 서비스가 검증한다.
                        .requestMatchers(HttpMethod.GET, "/api/external/v1/headless/**")
                        .permitAll()
                        // 임베드 스크립트·JSON은 허용 도메인 검사를 서비스가 강제한다.
                        .requestMatchers(HttpMethod.GET, "/api/embed/v1/**")
                        .permitAll()
                        .requestMatchers(HttpMethod.OPTIONS, "/api/embed/v1/**")
                        .permitAll()
                        // 비로그인 API 사용 신청 접수(승인 전 토큰 미발급, IP 제한은 서비스가 강제)
                        .requestMatchers(HttpMethod.POST, "/api/public/api-token-requests")
                        .permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/content/contents", "/api/content/contents/**")
                        .access((authenticationSupplier, context) ->
                                new AuthorizationDecision(allowPublicContentRead || isAuthenticated(authenticationSupplier))
                        )
                        .requestMatchers(HttpMethod.POST, "/api/content/contents/hits")
                        .access((authenticationSupplier, context) ->
                                new AuthorizationDecision(allowPublicContentRead || isAuthenticated(authenticationSupplier))
                        )
                        .requestMatchers(HttpMethod.GET, "/api/search", "/api/search/**")
                        .access((authenticationSupplier, context) ->
                                new AuthorizationDecision(allowPublicContentRead || isAuthenticated(authenticationSupplier))
                        )
                        // Publish: 브랜딩·기능 토글·동의 배너 정보, 브랜딩 파일, 처리방침은 공개 화면 렌더에 필요해 동일 규칙
                        .requestMatchers(HttpMethod.GET, "/api/site/config", "/api/site/branding/logo",
                                "/api/site/branding/favicon", "/api/site/privacy-policy")
                        .access((authenticationSupplier, context) ->
                                new AuthorizationDecision(allowPublicContentRead || isAuthenticated(authenticationSupplier))
                        )
                        // Publish: 동의·거부·철회 기록은 비로그인 방문자가 남긴다(rate limit 대상)
                        .requestMatchers(HttpMethod.POST, "/api/site/consent")
                        .access((authenticationSupplier, context) ->
                                new AuthorizationDecision(allowPublicContentRead || isAuthenticated(authenticationSupplier))
                        )
                        // Publish: 배너·팝업 공개 조회와 배너 노출·클릭 기록도 콘텐츠 공개 읽기와 동일 규칙
                        .requestMatchers(HttpMethod.GET, "/api/site/banners", "/api/site/popups")
                        .access((authenticationSupplier, context) ->
                                new AuthorizationDecision(allowPublicContentRead || isAuthenticated(authenticationSupplier))
                        )
                        .requestMatchers(HttpMethod.POST, "/api/site/banners/*/events")
                        .access((authenticationSupplier, context) ->
                                new AuthorizationDecision(allowPublicContentRead || isAuthenticated(authenticationSupplier))
                        )
                        // Publish: 적용 CSS 테마 정보와 해시 URL 본문도 콘텐츠 공개 읽기와 동일 규칙
                        .requestMatchers(HttpMethod.GET, "/api/publish/css-theme", "/api/publish/css-theme/**")
                        .access((authenticationSupplier, context) ->
                                new AuthorizationDecision(allowPublicContentRead || isAuthenticated(authenticationSupplier))
                        )
                        .requestMatchers(HttpMethod.GET, "/api/seo/status")
                        .hasRole("SUPER_ADMIN")
                        .requestMatchers(HttpMethod.GET, "/sitemap.xml", "/robots.txt", "/ai.txt", "/llm.txt")
                        .access((authenticationSupplier, context) ->
                                new AuthorizationDecision(allowPublicContentRead || isAuthenticated(authenticationSupplier))
                        )
                        .requestMatchers(HttpMethod.GET, "/api/asset", "/api/asset/**")
                        .access((authenticationSupplier, context) ->
                                new AuthorizationDecision(allowPublicAssetRead || isAuthenticated(authenticationSupplier))
                        )
                        // Author: 로컬 스토리지 서명 URL — token 쿼리로만 인증(브라우저 직접 PUT/GET, 세션 없음)
                        .requestMatchers(HttpMethod.PUT, storageContentPath)
                        .permitAll()
                        .requestMatchers(HttpMethod.GET, storageContentPath)
                        .permitAll()
                        .requestMatchers(HttpMethod.OPTIONS, storageContentPath)
                        .permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/public/account-requests/meta/**")
                        .permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/public/account-requests")
                        .permitAll()
                        .anyRequest().authenticated()
                )
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(authenticationEntryPoint)
                        .accessDeniedHandler(accessDeniedHandler))
                .addFilterAfter(userPrincipalIntegrityFilter, SecurityContextHolderFilter.class)
                .addFilterAfter(mustChangePasswordFilter, UserPrincipalIntegrityFilter.class)
                .addFilterBefore(sqlInjectionRequestFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(xssParameterFilter, SqlInjectionRequestFilter.class)
                .addFilterBefore(jsonBodyXssFilter, XssParameterFilter.class)
                .addFilterBefore(crlfFilter, JsonBodyXssFilter.class);

        AuditRequestContentCachingFilter auditCaching = auditRequestContentCachingFilter.getIfAvailable();
        if (auditCaching != null) {
            http.addFilterBefore(auditCaching, CrlfFilter.class);
            // rate limit은 본문 캐싱·XSS 검사보다 먼저 실행해 초과 요청의 처리 비용을 최소화한다.
            http.addFilterBefore(publicWriteRateLimitFilter, AuditRequestContentCachingFilter.class);
        } else {
            http.addFilterBefore(publicWriteRateLimitFilter, CrlfFilter.class);
        }

        return http.build();
    }

    // 로그인/로그아웃은 위 authorizeHttpRequests에서 permitAll로 허용한다.
    // WebSecurity.ignoring() 우회는 Spring Security가 권장하지 않고 기동 WARN을 남기므로 쓰지 않는다.
    // 컨트롤러에서 AuthenticationManager 기반 인증/세션 저장을 직접 수행하는 점은 동일하다.

    @Bean
    @ConditionalOnMissingBean(AuthenticationManager.class)
    public AuthenticationManager authenticationManager(AuthenticationConfiguration authenticationConfiguration)
            throws Exception {
        return authenticationConfiguration.getAuthenticationManager();
    }

    /**
     * Spring Security 6.2+ FilterOrderRegistration에 커스텀 필터 order 등록.
     * UsernamePasswordAuthenticationFilter order 기준으로 그 앞에 배치할 order 부여.
     */
    @SuppressWarnings("java:S3011")
    private void registerCustomFilterOrders(HttpSecurity http) throws ReflectiveOperationException {
        java.lang.reflect.Field filterOrdersField = http.getClass().getDeclaredField("filterOrders");
        filterOrdersField.setAccessible(true);
        Object filterOrderRegistration = filterOrdersField.get(http);
        Class<?> regClass = filterOrderRegistration.getClass();
        java.lang.reflect.Method getOrder = regClass.getDeclaredMethod("getOrder", Class.class);
        getOrder.setAccessible(true);
        java.lang.reflect.Method put = regClass.getDeclaredMethod("put", Class.class, int.class);
        put.setAccessible(true);
        int usernamePasswordOrder = (Integer) getOrder.invoke(filterOrderRegistration, UsernamePasswordAuthenticationFilter.class);
        // SqlInjection이 UsernamePassword 직전 슬롯(-100). 실행 순서: RateLimit → (Audit) → Crlf → JsonBodyXss → XssParameter → SqlInjection → UP
        put.invoke(filterOrderRegistration, SqlInjectionRequestFilter.class, usernamePasswordOrder - 100);
        put.invoke(filterOrderRegistration, XssParameterFilter.class, usernamePasswordOrder - 200);
        put.invoke(filterOrderRegistration, JsonBodyXssFilter.class, usernamePasswordOrder - 300);
        put.invoke(filterOrderRegistration, CrlfFilter.class, usernamePasswordOrder - 500);
        if (auditRequestContentCachingFilter.getIfAvailable() != null) {
            put.invoke(filterOrderRegistration, AuditRequestContentCachingFilter.class, usernamePasswordOrder - 700);
        }
        put.invoke(filterOrderRegistration, PublicWriteRateLimitFilter.class, usernamePasswordOrder - 900);
    }

    private boolean isAuthenticated(java.util.function.Supplier<? extends org.springframework.security.core.Authentication> authenticationSupplier) {
        try {
            org.springframework.security.core.Authentication a = authenticationSupplier.get();
            // AnonymousAuthenticationToken도 isAuthenticated()가 true다. 익명을 인증으로
            // 세면 allow-public-*=false 운영에서도 공개 읽기가 열리므로 명시적으로 제외한다.
            return a != null
                    && a.isAuthenticated()
                    && !(a instanceof org.springframework.security.authentication.AnonymousAuthenticationToken);
        } catch (RuntimeException ignored) {
            return false;
        }
    }

    @Bean
    public PasswordEncoder passwordEncoder(
            @Value("${auth.password-pepper:}") String passwordPepper) {
        return new PepperedPasswordEncoder(passwordPepper, new BCryptPasswordEncoder());
    }
}
