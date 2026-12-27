package com.sunset.cms.author.system.mail.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import lombok.Getter;
import lombok.Setter;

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

    /**
     * true일 때 실제 외부 발송을 시도한다. {@link com.sunset.cms.author.system.mail.config.MailConfiguration}에서
     * SMTP 가능 여부({@link org.springframework.mail.javamail.JavaMailSender})와 함께 판단한다.
     * HTTP API 전용 구현으로 바꾼 뒤에는 “API 설정이 유효한지”를 이 플래그와 함께 묶으면 된다.
     */
    private boolean enabled = false;

    /**
     * 발신(From) 주소. SMTP에서는 {@code MimeMessageHelper#setFrom}에 사용.
     * 비어 있으면 {@code spring.mail.username} 을 From으로 쓴다.
     * HTTP API(SendGrid 등)에서도 동일하게 “보낸 사람” 필드에 매핑하면 된다.
     */
    private String from = "";

    

    

    

    
}
