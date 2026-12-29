package com.sunset.cms.infra.security;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * {@link PublicWriteRateLimitProperties}를 스프링 빈으로 등록합니다.
 */
@Configuration
@EnableConfigurationProperties(PublicWriteRateLimitProperties.class)
public class PublicWriteRateLimitConfiguration {
}
