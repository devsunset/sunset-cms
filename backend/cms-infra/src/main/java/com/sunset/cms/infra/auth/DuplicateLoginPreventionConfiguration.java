package com.sunset.cms.infra.auth;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * {@link DuplicateLoginPreventionProperties}를 스프링 빈으로 등록합니다.
 */
@Configuration
@EnableConfigurationProperties(DuplicateLoginPreventionProperties.class)
public class DuplicateLoginPreventionConfiguration {
}

