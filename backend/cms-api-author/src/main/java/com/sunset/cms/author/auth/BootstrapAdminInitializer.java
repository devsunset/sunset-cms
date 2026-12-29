package com.sunset.cms.author.auth;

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
 * 최초 관리자 부트스트랩.
 *
 * <p>초기 스키마에는 알려진 비밀번호를 가진 시드 계정을 심지 않는다. {@code cms_user}가
 * 비어 있는 신규 설치에서만 환경 변수 {@code CMS_BOOTSTRAP_ADMIN_USERID} /
 * {@code CMS_BOOTSTRAP_ADMIN_PASSWORD} 로 SUPER_ADMIN 계정을 생성하고, 첫 로그인 시
 * 비밀번호 변경을 강제한다. {@code CMS_BOOTSTRAP_ADMIN_EMAIL} 을 주면 최초 관리자
 * 이메일을 함께 등록한다(없으면 첫 프로필 저장 때 입력해야 한다).
 * 비밀번호 변경을 강제한다({@code must_change_password=TRUE}).
 *
 * <p>사용자가 이미 존재하면 계정은 만들지 않는다. 사용자가 없는데 부트스트랩 비밀번호가
 * 없거나 너무 짧으면 기동을 실패시켜, 관리자 없는 상태로 조용히 뜨는 것을 막는다.
 * 비밀번호 값은 로그에 남기지 않는다.
 *
 * <p>최초 관리자에게는 기본 결재 라인(1단 ANY, 결재자=본인)도 함께 보장한다.
 * V1 마이그레이션의 결재 라인 시드는 관리자 계정이 생기기 전에 실행돼 빈 설치에서는
 * 아무것도 심지 못하므로, 결재 라인이 없으면 첫 발행 신청이 "결재 라인이 설정되지
 * 않았습니다"로 막힌다. 이미 단계가 설정된 라인은 건드리지 않는다.
 * 자기 승인 방지(기본 ON)에서는 본인뿐인 기본 라인으로 발행할 수 없으므로,
 * 기본 라인을 만들 때 두 번째 승인자 추가 또는 설정 해제 방법을 경고 로그로 안내한다.
 */
@Component
@Order(100)
public class BootstrapAdminInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(BootstrapAdminInitializer.class);
    private static final int MIN_PASSWORD_LENGTH = 12;

    private final JdbcTemplate jdbcTemplate;
    private final PasswordEncoder passwordEncoder;
    private final String bootstrapUserId;
    private final String bootstrapPassword;
    private final String bootstrapEmail;
    private final boolean preventSelfApproval;

    public BootstrapAdminInitializer(
            JdbcTemplate jdbcTemplate,
            PasswordEncoder passwordEncoder,
            @Value("${cms.bootstrap.admin-userid:${CMS_BOOTSTRAP_ADMIN_USERID:admin}}")
                    String bootstrapUserId,
            @Value("${cms.bootstrap.admin-password:${CMS_BOOTSTRAP_ADMIN_PASSWORD:}}")
                    String bootstrapPassword,
            @Value("${cms.bootstrap.admin-email:${CMS_BOOTSTRAP_ADMIN_EMAIL:}}")
                    String bootstrapEmail,
            @Value("${cms.approval.prevent-self-approval:${CMS_APPROVAL_PREVENT_SELF_APPROVAL:true}}")
                    boolean preventSelfApproval) {
        this.jdbcTemplate = jdbcTemplate;
        this.passwordEncoder = passwordEncoder;
        this.bootstrapUserId = bootstrapUserId;
        this.bootstrapPassword = bootstrapPassword;
        this.bootstrapEmail = bootstrapEmail;
        this.preventSelfApproval = preventSelfApproval;
    }

    @Override
    public void run(ApplicationArguments args) {
        String userId =
                (bootstrapUserId == null || bootstrapUserId.isBlank()) ? "admin" : bootstrapUserId.trim();
        Integer userCount =
                jdbcTemplate.queryForObject("SELECT COUNT(*) FROM cms_user", Integer.class);
        if (userCount != null && userCount > 0) {
            // 기존 설치: 계정은 만들지 않되, 부트스트랩 관리자에게 결재 라인이
            // 아예 없으면 기본 라인을 보장한다(첫 발행이 막히지 않도록).
            ensureDefaultApprovalLine(userId);
            return;
        }
        if (bootstrapPassword == null || bootstrapPassword.length() < MIN_PASSWORD_LENGTH) {
            throw new IllegalStateException(
                    "cms_user is empty and CMS_BOOTSTRAP_ADMIN_PASSWORD is not set or shorter than "
                            + MIN_PASSWORD_LENGTH
                            + " characters. Set it in the environment to create the first administrator.");
        }
        String email = bootstrapEmail == null ? "" : bootstrapEmail.trim();
        if (!email.isEmpty() && !email.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) {
            throw new IllegalStateException(
                    "CMS_BOOTSTRAP_ADMIN_EMAIL is set but is not a valid email address.");
        }
        jdbcTemplate.update(
                "INSERT INTO cms_user (userid, password, email, role_id, username, account_status,"
                        + " must_change_password, created_at, updated_at)"
                        + " VALUES (?, ?, ?, 'SUPER_ADMIN', ?, 'ACTIVE', TRUE, NOW(), NOW())",
                userId,
                passwordEncoder.encode(bootstrapPassword),
                email.isEmpty() ? null : email,
                userId);
        log.info("Bootstrap administrator created: userid={} (password change required on first login)", userId);
        ensureDefaultApprovalLine(userId);
    }

    /**
     * 부트스트랩 관리자의 USER_DEFAULT 결재 라인이 없거나 단계가 비어 있으면
     * 1단(ANY, 결재자=본인) 기본 라인을 만든다. 이미 단계가 있으면 그대로 둔다.
     * 해당 사용자가 없으면 아무것도 하지 않는다.
     */
    private void ensureDefaultApprovalLine(String userId) {
        Integer exists =
                jdbcTemplate.queryForObject(
                        "SELECT COUNT(*) FROM cms_user WHERE userid = ?", Integer.class, userId);
        if (exists == null || exists == 0) {
            return;
        }
        jdbcTemplate.update(
                "INSERT INTO cms_approval_line (owner_user_id, scope_type, name, active, created_at, updated_at)"
                        + " VALUES (?, 'USER_DEFAULT', '나의 결재 라인', TRUE, NOW(), NOW())"
                        + " ON CONFLICT (owner_user_id)"
                        + " WHERE scope_type = 'USER_DEFAULT'"
                        + " AND site_node_id IS NULL AND content_type_id IS NULL"
                        + " DO NOTHING",
                userId);
        Long lineId =
                jdbcTemplate.queryForObject(
                        "SELECT id FROM cms_approval_line WHERE owner_user_id = ?"
                                + " AND scope_type = 'USER_DEFAULT'"
                                + " AND site_node_id IS NULL AND content_type_id IS NULL",
                        Long.class,
                        userId);
        if (lineId == null) {
            return;
        }
        Integer stageCount =
                jdbcTemplate.queryForObject(
                        "SELECT COUNT(*) FROM cms_approval_line_stage WHERE approval_line_id = ?",
                        Integer.class,
                        lineId);
        if (stageCount != null && stageCount > 0) {
            return;
        }
        jdbcTemplate.update(
                "INSERT INTO cms_approval_line_stage (approval_line_id, stage_no, rule, created_at, updated_at)"
                        + " VALUES (?, 1, 'ANY', NOW(), NOW())"
                        + " ON CONFLICT (approval_line_id, stage_no) DO NOTHING",
                lineId);
        Long stageId =
                jdbcTemplate.queryForObject(
                        "SELECT id FROM cms_approval_line_stage WHERE approval_line_id = ? AND stage_no = 1",
                        Long.class,
                        lineId);
        if (stageId == null) {
            return;
        }
        jdbcTemplate.update(
                "INSERT INTO cms_approval_line_stage_approver (stage_id, approver_user_id, sort_order, created_at)"
                        + " VALUES (?, ?, 0, NOW())"
                        + " ON CONFLICT (stage_id, approver_user_id) DO NOTHING",
                stageId,
                userId);
        log.info("Default approval line ensured for bootstrap administrator: userid={}", userId);
        if (preventSelfApproval) {
            log.warn(
                    "Default approval line approver is the bootstrap administrator only, and"
                            + " self-approval prevention is ON: publishing will be blocked until a second"
                            + " approver is added and set on the approval line, or"
                            + " CMS_APPROVAL_PREVENT_SELF_APPROVAL=false is set for single-administrator operation.");
        }
    }
}
