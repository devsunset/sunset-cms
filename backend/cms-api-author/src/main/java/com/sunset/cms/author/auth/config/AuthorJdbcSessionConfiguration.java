package com.sunset.cms.author.auth.config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.session.jdbc.config.annotation.web.http.EnableJdbcHttpSession;

@Configuration
@ConditionalOnProperty(prefix = "cms.redis", name = "enabled", havingValue = "false")
@EnableJdbcHttpSession
public class AuthorJdbcSessionConfiguration {}
