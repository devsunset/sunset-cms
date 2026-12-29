package com.sunset.cms.infra.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;
import java.util.Objects;

/**
 * 브라우저 기반 클라이언트(또는 BFF)가 <b>다른 오리진</b>에서 API를 호출할 때 필요한 CORS 응답 헤더를 설정합니다.
 * <p><b>왜 복잡해 보이나:</b> {@code Access-Control-Allow-Origin: *} 일 때는 스펙상
 * {@code Access-Control-Allow-Credentials: true}(쿠키 전송)와 <b>동시에 사용할 수 없습니다</b>.
 * 그래서 와일드카드 오리진이면 credentials를 끄고, 명시 오리진 목록이면 credentials를 켭니다.</p>
 * <p>값은 {@code cors.allowed-origins} 등 yml에서 읽으며, 쉼표로 여러 도메인을 줄 수 있습니다.</p>
 */
@Configuration
/**
 * CorsConfig 클래스.
 *
 * 스프링 빈과 인프라 동작 방식을 조합하는 설정 클래스이다.
 * 프로파일/조건부 설정에 따라 런타임 구성 요소를 일관되게 초기화한다.
 */
public class CorsConfig {

    @Value("${cors.allowed-origins:}")
    private String allowedOriginsConfig;

    @Value("${cors.allowed-methods:GET,POST,PUT,DELETE,PATCH,OPTIONS}")
    private String allowedMethodsConfig;

    @Value("${cors.allowed-headers:*}")
    private String allowedHeadersConfig;

    @Value("${cors.max-age:3600}")
    private long maxAge;

    /**
     * 스프링 시큐리티 {@link org.springframework.security.config.Customizer#withDefaults()} CORS에 연결되는 소스 빈입니다.
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        // 미설정(빈 값)은 전면 허용이 아니라 CORS 차단이다. 허용 오리진은 명시해야 한다.
        String originsConfig = Objects.requireNonNullElse(allowedOriginsConfig, "");
        List<String> origins = Arrays.stream(originsConfig.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();

        CorsConfiguration config = new CorsConfiguration();
        // 와일드카드 허용 시 credential(true)는 스펙상 금지되므로 false로 고정
        if (origins.isEmpty()) {
            config.setAllowCredentials(false);
        } else if (origins.size() == 1 && "*".equals(origins.get(0))) {
            config.addAllowedOriginPattern("*");
            config.setAllowCredentials(false);
        } else {
            // 명시 오리진 목록일 때만 세션 쿠키/인증 헤더 전달 허용
            origins.forEach(config::addAllowedOrigin);
            config.setAllowCredentials(true);
        }
        String methodsConfig = Objects.requireNonNullElse(allowedMethodsConfig, "GET,POST,PUT,DELETE,PATCH,OPTIONS");
        config.setAllowedMethods(Arrays.asList(methodsConfig.split(",")));
        String headersConfig = Objects.requireNonNullElse(allowedHeadersConfig, "*");
        // 헤더도 동일하게 와일드카드/명시 목록을 분기한다.
        if ("*".equals(headersConfig.trim())) {
            config.addAllowedHeader("*");
        } else {
            config.setAllowedHeaders(Arrays.asList(headersConfig.split(",")));
        }
        // Preflight 캐시 TTL: 과도하게 길면 정책 변경 반영이 지연되므로 yml에서 조정 가능하게 둔다.
        config.setMaxAge(maxAge);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        // API/정적 리소스 포함 전 경로에 동일 CORS 정책 적용
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
