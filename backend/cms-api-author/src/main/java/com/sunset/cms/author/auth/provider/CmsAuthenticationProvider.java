package com.sunset.cms.author.auth.provider;

import com.sunset.cms.author.auth.exception.AccountLockedAuthenticationException;
import com.sunset.cms.author.auth.service.AuthService;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.Collection;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.hierarchicalroles.RoleHierarchy;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class CmsAuthenticationProvider implements AuthenticationProvider {

    private static final String ROLE_PREFIX = "ROLE_";

    private final AuthService authService;
    private final RoleHierarchy roleHierarchy;

    @Override
    public Authentication authenticate(Authentication authentication) throws AuthenticationException {
        if (authentication.isAuthenticated()) {
            return authentication;
        }
        String username = authentication.getName();
        String password = authentication.getCredentials() != null
                ? authentication.getCredentials().toString()
                : null;

        AuthService.UserEntity user;
        try {
            user = authService.authenticateUser(username, password);
        } catch (BusinessException e) {
            throw toAuthenticationException(e);
        }

        String role = user.roleName();
        if (role == null || role.isBlank()) {
            role = "VIEWER";
        }
        String normalizedRole = role;
        if (normalizedRole.startsWith(ROLE_PREFIX)) {
            normalizedRole = normalizedRole.substring(ROLE_PREFIX.length());
        }
        String authorityRole = ROLE_PREFIX + normalizedRole;
        List<GrantedAuthority> roleAuthorities = List.of(new SimpleGrantedAuthority(authorityRole));
        Collection<? extends GrantedAuthority> authorities =
                roleHierarchy.getReachableGrantedAuthorities(roleAuthorities);

        UserPrincipal principal =
                new UserPrincipal(
                        user.userId(),
                        user.displayName(),
                        authorityRole,
                        user.roleId(),
                        Boolean.TRUE.equals(user.mustChangePassword()));
        return new UsernamePasswordAuthenticationToken(principal, null, authorities);
    }

    @Override
    public boolean supports(Class<?> authentication) {
        return UsernamePasswordAuthenticationToken.class.isAssignableFrom(authentication);
    }

    private static AuthenticationException toAuthenticationException(BusinessException e) {
        ErrorCode code = e.getErrorCode();
        if (code == ErrorCode.TOO_MANY_LOGIN_ATTEMPTS) {
            return new LockedException(e.getMessage(), e);
        }
        if (code == ErrorCode.ACCOUNT_LOCKED) {
            String msg = e.getMessage();
            if (msg == null || msg.isBlank()) {
                msg = ErrorCode.ACCOUNT_LOCKED.getMessage();
            }
            return new AccountLockedAuthenticationException(msg, e);
        }
        if (code == ErrorCode.UNAUTHORIZED) {
            return new DisabledException(e.getMessage(), e);
        }
        return new BadCredentialsException(e.getMessage(), e);
    }
}
