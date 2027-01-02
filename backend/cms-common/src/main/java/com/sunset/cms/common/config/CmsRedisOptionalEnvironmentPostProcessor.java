package com.sunset.cms.common.config;

import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;
import org.springframework.util.StringUtils;

/**
 * Redis 끔({@code cms.redis.enabled=false}, 환경변수 {@code CMS_REDIS_ENABLED}) 처리.
 *
 * <p>Redis 자동설정을 제외해 {@code StringRedisTemplate} 등 Redis 빈이 아예 생기지 않게 하고,
 * author 세션은 JDBC 저장소로 고정한다. worker는 cms-infra에 의존하지 않으므로
 * 이 클래스는 전 모듈이 의존하는 cms-common에 둔다. 등록은 {@code META-INF/spring.factories}의
 * {@code org.springframework.boot.EnvironmentPostProcessor} 키로 한다
 * ({@code META-INF/spring/<인터페이스명>} 파일은 자동설정 전용이라 읽히지 않는다).
 */
public class CmsRedisOptionalEnvironmentPostProcessor implements EnvironmentPostProcessor, Ordered {

    static final String CMS_REDIS_ENABLED = "cms.redis.enabled";
    static final String SPRING_AUTOCONFIGURE_EXCLUDE = "spring.autoconfigure.exclude";
    static final String SPRING_SESSION_STORE_TYPE = "spring.session.store-type";

    private static final Set<String> REDIS_AUTOCONFIG_CLASSES = Set.of(
            "org.springframework.boot.data.redis.autoconfigure.DataRedisAutoConfiguration",
            "org.springframework.boot.data.redis.autoconfigure.DataRedisReactiveAutoConfiguration",
            "org.springframework.boot.data.redis.autoconfigure.DataRedisRepositoriesAutoConfiguration",
            "org.springframework.boot.data.redis.autoconfigure.health.DataRedisHealthContributorAutoConfiguration",
            "org.springframework.boot.data.redis.autoconfigure.health.DataRedisReactiveHealthContributorAutoConfiguration");

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        boolean redisEnabled = environment.getProperty(CMS_REDIS_ENABLED, Boolean.class, Boolean.TRUE);
        if (redisEnabled) {
            return;
        }
        LinkedHashSet<String> excludes = new LinkedHashSet<>();
        String existing = environment.getProperty(SPRING_AUTOCONFIGURE_EXCLUDE);
        if (StringUtils.hasText(existing)) {
            for (String part : existing.split(",")) {
                String t = part.trim();
                if (!t.isEmpty()) {
                    excludes.add(t);
                }
            }
        }
        excludes.addAll(REDIS_AUTOCONFIG_CLASSES);

        Map<String, Object> map = new HashMap<>();
        map.put(SPRING_AUTOCONFIGURE_EXCLUDE, String.join(",", excludes));
        // Publish 모듈은 spring-session 미사용 — store-type 고정 시 불필요한 세션 자동설정만 유발할 수 있음
        String appName = environment.getProperty("spring.application.name", "");
        if ("cms-author".equals(appName)) {
            map.put(SPRING_SESSION_STORE_TYPE, "jdbc");
        }
        environment.getPropertySources().addFirst(new MapPropertySource("cmsRedisOptional", map));
    }

    @Override
    public int getOrder() {
        return Ordered.LOWEST_PRECEDENCE;
    }
}
