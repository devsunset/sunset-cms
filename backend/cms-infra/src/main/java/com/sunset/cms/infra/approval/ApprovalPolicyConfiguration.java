package com.sunset.cms.infra.approval;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * {@link ApprovalPolicyProperties}를 스프링 빈으로 등록합니다.
 */
@Configuration
@EnableConfigurationProperties(ApprovalPolicyProperties.class)
public class ApprovalPolicyConfiguration {
}
