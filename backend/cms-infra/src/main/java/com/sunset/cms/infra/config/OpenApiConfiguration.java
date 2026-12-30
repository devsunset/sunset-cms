package com.sunset.cms.infra.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * SpringDoc(OpenAPI 3) UI에서 보여 줄 API 메타데이터와 <b>세션 쿠키 기반 인증</b> 스키마를 정의합니다.
 * <p>Author API는 로그인 후 {@code Set-Cookie}로 세션을 주므로, Swagger에서 “Authorize” 할 때
 * 쿠키 이름을 맞춰야 합니다. 여기서는 {@code APIKEY in COOKIE} 형태로 SESSION 쿠키를 설명합니다.</p>
 */
@Configuration
public class OpenApiConfiguration {

    @Value("${openapi.title:SUNSET CMS API}")
    private String title;

    @Value("${openapi.description:API 문서}")
    private String description;

    @Value("${openapi.version:v1.0.0}")
    private String version;

    @Bean
    public OpenAPI openAPI() {
        String securitySchemeName = "sessionCookie";
        return new OpenAPI()
                .info(new Info()
                        .title(title)
                        .description(description)
                        .version(version))
                .addSecurityItem(new SecurityRequirement().addList(securitySchemeName))
                .components(new Components()
                        .addSecuritySchemes(securitySchemeName,
                                new SecurityScheme()
                                        .name("SESSION")
                                        .type(SecurityScheme.Type.APIKEY)
                                        .in(SecurityScheme.In.COOKIE)
                                        .description(
                                                "Spring Session (Redis 또는 JDBC). 로그인(POST /api/auth/login) 후 "
                                                        + "Set-Cookie로 전달되는 세션 쿠키입니다.")));
    }
}
