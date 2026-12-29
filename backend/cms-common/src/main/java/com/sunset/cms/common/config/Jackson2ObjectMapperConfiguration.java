package com.sunset.cms.common.config;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Spring Boot 4는 Jackson 3를 기본으로 사용해 Jackson 2 {@link ObjectMapper} 빈을 만들지 않는다.
 * 애플리케이션 코드(감사·보안 필터·검색 색인 등)가 Jackson 2 API를 주입받아 쓰므로,
 * 기존 동작(JavaTimeModule, 날짜 타임스탬프 비활성화, 알 수 없는 속성 무시)과 동일하게
 * Jackson 2 ObjectMapper 빈을 명시적으로 등록한다.
 */
@Configuration
public class Jackson2ObjectMapperConfiguration {

    @Bean
    @ConditionalOnMissingBean(ObjectMapper.class)
    public ObjectMapper objectMapper() {
        ObjectMapper mapper = new ObjectMapper();
        mapper.registerModule(new JavaTimeModule());
        mapper.disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
        mapper.disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
        return mapper;
    }
}
