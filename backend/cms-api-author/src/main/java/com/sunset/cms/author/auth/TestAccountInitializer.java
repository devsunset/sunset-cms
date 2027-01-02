package com.sunset.cms.author.auth;

import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * 권한별 테스트 계정 초기화(로컬 설치 전용).
 *
 * <p>install은 로컬 설치에서 {@code CMS_TEST_ACCOUNTS_ENABLED=true}와 공통 비밀번호
 * {@code CMS_TEST_ACCOUNT_PASSWORD}를 넣고, 최초 관리자 파일에 아래 5개 계정을 안내한다.
 * 이 초기화기가 없으면 안내된 계정이 실제로는 존재하지 않아 로그인할 수 없다.
 *
 * <p>활성화된 경우에만, 없는 계정만 생성한다(기존 계정의 비밀번호·역할은 건드리지 않는다).
 * 비밀번호가 없거나 짧으면 계정을 만들지 않고 경고만 남긴다(기동은 막지 않는다).
 * 비밀번호 값은 로그에 남기지 않는다. 운영 환경에서는 활성화하지 않는다.
 */
@Component
@Order(110)
public class TestAccountInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(TestAccountInitializer.class);
    private static final int MIN_PASSWORD_LENGTH = 12;

    /** install 안내와 같은 계정·역할 목록. */
    static final List<String[]> TEST_ACCOUNTS =
            List.of(
                    new String[] {"test-super-admin", "SUPER_ADMIN"},
                    new String[] {"test-editor", "EDITOR"},
                    new String[] {"test-reviewer", "REVIEWER"},
                    new String[] {"test-author", "AUTHOR"},
                    new String[] {"test-viewer", "VIEWER"});

    private final JdbcTemplate jdbcTemplate;
    private final PasswordEncoder passwordEncoder;
    private final boolean enabled;
    private final String password;

    public TestAccountInitializer(
            JdbcTemplate jdbcTemplate,
            PasswordEncoder passwordEncoder,
            @Value("${cms.test-accounts.enabled:${CMS_TEST_ACCOUNTS_ENABLED:false}}") boolean enabled,
            @Value("${cms.test-accounts.password:${CMS_TEST_ACCOUNT_PASSWORD:}}") String password) {
        this.jdbcTemplate = jdbcTemplate;
        this.passwordEncoder = passwordEncoder;
        this.enabled = enabled;
        this.password = password;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!enabled) {
            return;
        }
        if (password == null || password.length() < MIN_PASSWORD_LENGTH) {
            log.warn(
                    "CMS_TEST_ACCOUNTS_ENABLED=true but CMS_TEST_ACCOUNT_PASSWORD is not set or shorter than {}"
                            + " characters. Test accounts were not created.",
                    MIN_PASSWORD_LENGTH);
            return;
        }
        String encoded = passwordEncoder.encode(password);
        int created = 0;
        for (String[] account : TEST_ACCOUNTS) {
            int inserted =
                    jdbcTemplate.update(
                            "INSERT INTO cms_user (userid, password, role_id, username, account_status,"
                                    + " must_change_password, created_at, updated_at)"
                                    + " VALUES (?, ?, ?, ?, 'ACTIVE', FALSE, NOW(), NOW())"
                                    + " ON CONFLICT (userid) DO NOTHING",
                            account[0],
                            encoded,
                            account[1],
                            account[0]);
            created += inserted;
        }
        log.info(
                "Test accounts ensured (local install only): {} created, {} already existed",
                created,
                TEST_ACCOUNTS.size() - created);
    }
}
