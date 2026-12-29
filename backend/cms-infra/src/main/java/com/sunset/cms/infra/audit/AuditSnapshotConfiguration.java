package com.sunset.cms.infra.audit;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * {@link AuditSnapshotProperties}를 스프링 빈으로 등록합니다.
 * <p>별도 로직은 없으며, {@code @ConfigurationProperties} 스캔을 활성화하는 역할만 합니다.</p>
 */
@Configuration
@EnableConfigurationProperties(AuditSnapshotProperties.class)
public class AuditSnapshotConfiguration {
}
