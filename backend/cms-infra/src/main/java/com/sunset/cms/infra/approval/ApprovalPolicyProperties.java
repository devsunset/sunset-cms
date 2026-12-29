package com.sunset.cms.infra.approval;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 승인(결재) 정책 설정.
 *
 * <p>바인딩: {@code cms.approval.*}. 기본값은 직무 분리(요청자 자기 승인 방지) ON이다.
 * 승인자가 한 명뿐인 소규모 운영에서는 자기 요청을 승인할 수 없게 되므로,
 * 두 번째 승인자를 두거나 이 설정을 명시적으로 꺼야 한다.</p>
 */
@ConfigurationProperties(prefix = "cms.approval")
@Getter
@Setter
public class ApprovalPolicyProperties {

    /**
     * {@code true}이면 요청자(상신자·신청자) 본인의 승인을 모든 승인 경로에서 거부한다
     * (발행 결재, 콘텐츠 결재, 자산 심의, 계정 신청 승인, GEO AI 생성물 승인).
     * 반려·취소는 본인도 할 수 있다.
     */
    private boolean preventSelfApproval = true;
}
