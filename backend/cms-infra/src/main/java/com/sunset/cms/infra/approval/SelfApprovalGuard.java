package com.sunset.cms.infra.approval;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 요청자 자기 승인 방지 가드. 모든 승인 경로가 이 한 곳을 경유해 정책
 * ({@code cms.approval.prevent-self-approval}, 기본 ON)을 동일하게 적용한다.
 */
@Component
@RequiredArgsConstructor
public class SelfApprovalGuard {

    private final ApprovalPolicyProperties properties;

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
        if (same) {
            throw new BusinessException(ErrorCode.SELF_APPROVAL_NOT_ALLOWED);
        }
    }
}
