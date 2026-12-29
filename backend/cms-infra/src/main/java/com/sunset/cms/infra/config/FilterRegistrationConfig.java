package com.sunset.cms.infra.config;

import com.sunset.cms.infra.audit.AuditRequestContentCachingFilter;
import com.sunset.cms.infra.security.CrlfFilter;
import com.sunset.cms.infra.security.JsonBodyXssFilter;
import com.sunset.cms.infra.security.PublicWriteRateLimitFilter;
import com.sunset.cms.infra.security.SqlInjectionRequestFilter;
import com.sunset.cms.infra.security.XssParameterFilter;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * 커스텀 {@link jakarta.servlet.Filter} 빈이 스프링 부트에 의해 <b>서블릿 컨테이너에 자동 등록</b>되는 것을 막습니다.
 * <p><b>배경(초급자용):</b> 같은 필터 인스턴스가 (1) 톰캣 전역 필터로 한 번, (2) {@link org.springframework.security.web.SecurityFilterChain} 안에서 또 한 번
 * 실행되면 {@link org.springframework.web.filter.OncePerRequestFilter}의 “이미 처리함” 플래그 때문에
 * 보안 체인 쪽 필터가 <b>실행되지 않는</b> 상황이 생길 수 있습니다.</p>
 * <p>여기서는 {@link FilterRegistrationBean#setEnabled(boolean) setEnabled(false)}로 <b>서블릿 자동 등록만 끄고</b>,
 * 실제 순서 제어는 전부 {@link com.sunset.cms.infra.config.SecurityConfig}의 {@code addFilterBefore}에 맡깁니다.</p>
 */
@Configuration
/**
 * FilterRegistrationConfig 클래스.
 *
 * 스프링 빈과 인프라 동작 방식을 조합하는 설정 클래스이다.
 * 프로파일/조건부 설정에 따라 런타임 구성 요소를 일관되게 초기화한다.
 */
public class FilterRegistrationConfig {

    @Bean
    public FilterRegistrationBean<SqlInjectionRequestFilter> sqlInjectionRequestFilterRegistration(
            SqlInjectionRequestFilter filter) {
        FilterRegistrationBean<SqlInjectionRequestFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    public FilterRegistrationBean<XssParameterFilter> xssParameterFilterRegistration(
            XssParameterFilter filter) {
        FilterRegistrationBean<XssParameterFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    public FilterRegistrationBean<JsonBodyXssFilter> jsonBodyXssFilterRegistration(
            JsonBodyXssFilter filter) {
        FilterRegistrationBean<JsonBodyXssFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    public FilterRegistrationBean<CrlfFilter> crlfFilterRegistration(CrlfFilter filter) {
        FilterRegistrationBean<CrlfFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    public FilterRegistrationBean<PublicWriteRateLimitFilter> publicWriteRateLimitFilterRegistration(
            PublicWriteRateLimitFilter filter) {
        FilterRegistrationBean<PublicWriteRateLimitFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    @ConditionalOnBean(AuditRequestContentCachingFilter.class)
    public FilterRegistrationBean<AuditRequestContentCachingFilter> auditRequestContentCachingFilterRegistration(
            AuditRequestContentCachingFilter filter) {
        FilterRegistrationBean<AuditRequestContentCachingFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }
}

