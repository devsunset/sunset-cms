package com.sunset.cms.infra.apitoken.dto.response;

import java.util.List;

/** 인증된 API 토큰 주체. 외부 연동 호출의 소유자와 허용 범위를 나타낸다. */
public record ApiTokenPrincipalResponse(Long tokenId, String name, String organization, List<String> scopes) {
}
