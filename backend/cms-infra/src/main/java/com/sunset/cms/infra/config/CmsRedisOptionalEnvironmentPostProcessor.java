package com.sunset.cms.infra.config;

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
 * CmsRedisOptionalEnvironmentPostProcessor 클래스.
 *
 * 스프링 빈과 인프라 동작 방식을 조합하는 설정 클래스이다.
 * 프로파일/조건부 설정에 따라 런타임 구성 요소를 일관되게 초기화한다.
 */
public class CmsRedisOptionalEnvironmentPostProcessor implements EnvironmentPostProcessor, Ordered {

    static final String CMS_REDIS_ENABLED = "cms.redis.enabled";
    static final String SPRING_AUTOCONFIGURE_EXCLUDE = "spring.autoconfigure.exclude";
    static final String SPRING_SESSION_STORE_TYPE = "spring.session.store-type";

    private static final Set<String> REDIS_AUTOCONFIG_CLASSES = Set.of(
            "org.springframework.boot.data.redis.autoconfigure.DataRedisAutoConfiguration",
            "org.springframework.boot.data.redis.autoconfigure.DataRedisReactiveAutoConfiguration",
            "org.springframework.boot.data.redis.autoconfigure.DataRedisRepositoriesAutoConfiguration");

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
