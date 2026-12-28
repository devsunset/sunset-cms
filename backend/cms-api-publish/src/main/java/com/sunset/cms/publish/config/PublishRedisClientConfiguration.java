package com.sunset.cms.publish.config;

import io.lettuce.core.ClientOptions;
import org.springframework.boot.data.redis.autoconfigure.LettuceClientConfigurationBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * PublishRedisClientConfiguration 클래스.
 *
 * <p>publish에서 Redis는 로그인 세션이 아닌 선택적 캐시/히트 스트림이다. 연결이 끊긴
 * 동안 명령을 큐에 쌓아 두면(기본 ACCEPT_COMMANDS) Redis 중단 시 공개 조회가 명령
 * 타임아웃까지 매달리므로, 끊긴 상태의 명령은 즉시 거부(REJECT_COMMANDS)해 호출부의
 * DB 폴백(PublishService, SeoPublicFileService)이 바로 동작하게 한다. 재연결은
 * Lettuce 자동 재연결(기본값)에 맡기며, 복구 후에는 별도 조치 없이 캐시가 다시 쓰인다.</p>
 *
 * <p>author(세션 저장소)에는 적용하지 않는다. 로그인 실패 격리 동작은 기존 그대로다.
 * 명령/연결 타임아웃 값은 publish {@code application.yml}의
 * {@code spring.data.redis.timeout}/{@code connect-timeout}(기본 2초)이 담당한다.
 * 근거·검증 상태: docs/qa/failure-recovery.md 2절.</p>
 */
@Configuration
public class PublishRedisClientConfiguration {

    @Bean
    public LettuceClientConfigurationBuilderCustomizer publishLettuceClientCustomizer() {
        return builder -> builder.clientOptions(ClientOptions.builder()
                .autoReconnect(true)
                .disconnectedBehavior(ClientOptions.DisconnectedBehavior.REJECT_COMMANDS)
                .build());
    }
}
