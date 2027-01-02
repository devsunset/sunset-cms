package com.sunset.cms.author.system.identity.dto.request;

import jakarta.validation.constraints.Size;

/**
 * SSO 연결 테스트 요청.
 * issuer를 비우면 저장된 설정을, 입력하면 저장 전 입력값을 테스트한다.
 * client secret 등 비밀값은 받지 않으며 테스트에도 쓰지 않는다.
 */
public record IdentityConnectionTestRequest(@Size(max = 500) String issuer) {}
