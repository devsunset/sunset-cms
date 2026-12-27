package com.sunset.cms.system.mail.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * CmsMailProperties 클래스.
 *
 * 스프링 빈과 인프라 동작 방식을 조합하는 설정 클래스이다.
 * 프로파일/조건부 설정에 따라 런타임 구성 요소를 일관되게 초기화한다.
 */
@ConfigurationProperties(prefix = "cms.mail")
@Getter
@Setter
public class CmsMailProperties {

    /** true이고 JavaMailSender·발신 주소가 유효할 때만 실제 SMTP 발송. */
    private boolean enabled = false;

    /**
     * 발신(From) 주소. 비어 있으면 {@code spring.mail.username} 을 From으로 쓴다.
     */
    private String from = "";
}
