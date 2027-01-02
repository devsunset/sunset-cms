package com.sunset.cms.author.system.identity.dto.response;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * SSO 연결 테스트 결과.
 * 디스커버리 문서 도달성·설정 정합성 검증 범위이며, 실제 로그인(client_id·secret 유효성,
 * 인가 코드 교환)까지 보장하지 않는다. success는 FAIL 항목이 없을 때 true다.
 */
public record IdentityConnectionTestResponse(
        boolean success,
        String issuer,
        String discoveryUrl,
        long elapsedMillis,
        OffsetDateTime checkedAt,
        List<IdentityConnectionTestCheckResponse> checks) {}
