package com.sunset.cms.author.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * 최초 관리자 부트스트랩.
 *
 * <p>초기 스키마에는 알려진 비밀번호를 가진 시드 계정을 심지 않는다. {@code cms_user}가
 * 비어 있는 신규 설치에서만 환경 변수 {@code CMS_BOOTSTRAP_ADMIN_USERID} /
 * {@code CMS_BOOTSTRAP_ADMIN_PASSWORD} 로 SUPER_ADMIN 계정을 생성하고, 첫 로그인 시
 * 비밀번호 변경을 강제한다({@code must_change_password=TRUE}).
 *
 * <p>사용자가 이미 존재하면 아무것도 하지 않는다. 사용자가 없는데 부트스트랩 비밀번호가
 * 없거나 너무 짧으면 기동을 실패시켜, 관리자 없는 상태로 조용히 뜨는 것을 막는다.
 * 비밀번호 값은 로그에 남기지 않는다.
 */
@Component
public class BootstrapAdminInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(BootstrapAdminInitializer.class);
    private static final int MIN_PASSWORD_LENGTH = 12;

    private final JdbcTemplate jdbcTemplate;
    private final PasswordEncoder passwordEncoder;
    private final String bootstrapUserId;
    private final String bootstrapPassword;

    public BootstrapAdminInitializer(
            JdbcTemplate jdbcTemplate,
            PasswordEncoder passwordEncoder,
            @Value("${cms.bootstrap.admin-userid:${CMS_BOOTSTRAP_ADMIN_USERID:admin}}")
                    String bootstrapUserId,
            @Value("${cms.bootstrap.admin-password:${CMS_BOOTSTRAP_ADMIN_PASSWORD:}}")
                    String bootstrapPassword) {
        this.jdbcTemplate = jdbcTemplate;
        this.passwordEncoder = passwordEncoder;
        this.bootstrapUserId = bootstrapUserId;
        this.bootstrapPassword = bootstrapPassword;
    }

    @Override
    public void run(ApplicationArguments args) {
        Integer userCount =
                jdbcTemplate.queryForObject("SELECT COUNT(*) FROM cms_user", Integer.class);
        if (userCount != null && userCount > 0) {
            return;
        }
        if (bootstrapPassword == null || bootstrapPassword.length() < MIN_PASSWORD_LENGTH) {
            throw new IllegalStateException(
                    "cms_user is empty and CMS_BOOTSTRAP_ADMIN_PASSWORD is not set or shorter than "
                            + MIN_PASSWORD_LENGTH
                            + " characters. Set it in the environment to create the first administrator.");
        }
        String userId =
                (bootstrapUserId == null || bootstrapUserId.isBlank()) ? "admin" : bootstrapUserId.trim();
        jdbcTemplate.update(
                "INSERT INTO cms_user (userid, password, role_id, username, account_status,"
                        + " must_change_password, created_at, updated_at)"
                        + " VALUES (?, ?, 'SUPER_ADMIN', ?, 'ACTIVE', TRUE, NOW(), NOW())",
                userId,
                passwordEncoder.encode(bootstrapPassword),
                userId);
        log.info("Bootstrap administrator created: userid={} (password change required on first login)", userId);
    }
}
