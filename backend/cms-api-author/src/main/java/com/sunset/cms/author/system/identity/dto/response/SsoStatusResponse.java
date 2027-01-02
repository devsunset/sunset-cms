package com.sunset.cms.author.system.identity.dto.response;

/** 로그인 화면이 SSO 버튼 표시 여부를 판단하는 공개 응답. 설정 상세는 노출하지 않는다. */
public record SsoStatusResponse(boolean enabled, String displayName, String loginPath) {}
