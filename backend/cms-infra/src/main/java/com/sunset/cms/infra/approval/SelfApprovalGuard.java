package com.sunset.cms.infra.approval;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * 요청자 자기 승인 방지 가드. 모든 승인 경로가 이 한 곳을 경유해 정책
 * ({@code cms.approval.prevent-self-approval}, 기본 ON)을 동일하게 적용한다.
 */
@Component
public class SelfApprovalGuard {

    private final ApprovalPolicyProperties properties;
    private final JdbcTemplate jdbcTemplate;

    public SelfApprovalGuard(ApprovalPolicyProperties properties) {
        this(properties, (JdbcTemplate) null);
    }

    @Autowired
    public SelfApprovalGuard(ApprovalPolicyProperties properties,
            ObjectProvider<JdbcTemplate> jdbcTemplateProvider) {
        this.properties = properties;
        this.jdbcTemplate = jdbcTemplateProvider == null ? null : jdbcTemplateProvider.getIfAvailable();
    }

    private SelfApprovalGuard(ApprovalPolicyProperties properties, JdbcTemplate jdbcTemplate) {
        this.properties = properties;
        this.jdbcTemplate = jdbcTemplate;
    }

    /**
     * 단일 최고 관리자 예외: 예외 설정이 켜져 있고 활성 SUPER_ADMIN이
     * 승인자 한 명뿐이면 자기 승인을 허용한다. DB로 확인할 수 없으면
     * 예외를 적용하지 않는다.
     */
    private boolean isSingleAdminException(String actorUserId) {
        if (!properties.isAllowSingleAdminSelfApproval() || jdbcTemplate == null) {
            return false;
        }
        try {
            Long count = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM cms_user WHERE role_id = 'SUPER_ADMIN' AND account_status = 'ACTIVE'",
                    Long.class);
            if (count == null || count != 1L) {
                return false;
            }
            String soleAdmin = jdbcTemplate.queryForObject(
                    "SELECT userid FROM cms_user WHERE role_id = 'SUPER_ADMIN' AND account_status = 'ACTIVE'",
                    String.class);
            return actorUserId.equals(soleAdmin);
        } catch (RuntimeException e) {
            return false;
        }
    }

    /** 자기 승인 방지가 켜져 있는지. 우회 경로(직접 발행 등)의 조건 분기에 쓴다. */
    public boolean isPreventSelfApproval() {
        return properties.isPreventSelfApproval();
    }

    /**
     * 승인 행위자가 요청자 본인이면 거부한다. 요청자를 알 수 없으면(null·공백) 판단할 수 없어 통과시키되,
     * 각 승인 경로는 요청자 식별자를 확보한 뒤 호출해야 한다.
     */
    public void assertNotSelfApproval(String requesterUserId, String actorUserId) {
        assertNotSelfApproval(requesterUserId, actorUserId, false);
    }

    /** 계정 신청처럼 신청 아이디와 승인자 아이디의 대소문자가 다를 수 있는 경로용. */
    public void assertNotSelfApproval(String requesterUserId, String actorUserId, boolean ignoreCase) {
        if (!properties.isPreventSelfApproval()) {
            return;
        }
        if (requesterUserId == null || requesterUserId.isBlank()
                || actorUserId == null || actorUserId.isBlank()) {
            return;
        }
        boolean same = ignoreCase
                ? requesterUserId.trim().equalsIgnoreCase(actorUserId.trim())
                : requesterUserId.trim().equals(actorUserId.trim());
        if (same && !isSingleAdminException(actorUserId.trim())) {
            throw new BusinessException(ErrorCode.SELF_APPROVAL_NOT_ALLOWED);
        }
    }
}
