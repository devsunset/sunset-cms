package com.sunset.cms.infra.approval;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import org.junit.jupiter.api.Test;

class SelfApprovalGuardTest {

    private SelfApprovalGuard guard(boolean prevent) {
        ApprovalPolicyProperties properties = new ApprovalPolicyProperties();
        properties.setPreventSelfApproval(prevent);
        return new SelfApprovalGuard(properties);
    }

    @Test
    void defaultPolicyRejectsSelfApproval() {
        SelfApprovalGuard guard = new SelfApprovalGuard(new ApprovalPolicyProperties());
        assertThatThrownBy(() -> guard.assertNotSelfApproval("author1", "author1"))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.SELF_APPROVAL_NOT_ALLOWED);
    }

    @Test
    void otherApproverAllowed() {
        assertThatCode(() -> guard(true).assertNotSelfApproval("author1", "approver1"))
                .doesNotThrowAnyException();
    }

    @Test
    void policyOffAllowsSelfApproval() {
        assertThatCode(() -> guard(false).assertNotSelfApproval("author1", "author1"))
                .doesNotThrowAnyException();
    }

    @Test
    void ignoreCaseVariantMatchesAccountRequestIds() {
        assertThatThrownBy(() -> guard(true).assertNotSelfApproval("NewUser", "newuser", true))
                .isInstanceOf(BusinessException.class);
        assertThatCode(() -> guard(true).assertNotSelfApproval("NewUser", "newuser", false))
                .doesNotThrowAnyException();
    }

    @Test
    void unknownRequesterPasses() {
        assertThatCode(() -> guard(true).assertNotSelfApproval(null, "approver1"))
                .doesNotThrowAnyException();
        assertThatCode(() -> guard(true).assertNotSelfApproval("  ", "approver1"))
                .doesNotThrowAnyException();
    }
}
