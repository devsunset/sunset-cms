package com.sunset.cms.author.auth.config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.session.jdbc.config.annotation.web.http.EnableJdbcHttpSession;

@Configuration
@ConditionalOnProperty(prefix = "cms.redis", name = "enabled", havingValue = "false")
// Flyway 기준선의 세션 테이블(CMS_SPRING_SESSION)과 이름을 맞춘다.
// 속성 테이블은 프레임워크가 {tableName}_ATTRIBUTES로 고정한다.
@EnableJdbcHttpSession(tableName = "CMS_SPRING_SESSION")
public class AuthorJdbcSessionConfiguration {}
