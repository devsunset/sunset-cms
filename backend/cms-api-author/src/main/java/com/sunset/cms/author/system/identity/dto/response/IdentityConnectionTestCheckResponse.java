package com.sunset.cms.author.system.identity.dto.response;

/**
 * SSO 연결 테스트 항목 한 건의 결과.
 * status는 PASS(정상)·WARN(주의, 사용 가능)·FAIL(실패)·SKIP(앞 단계 실패로 미검사) 중 하나다.
 */
public record IdentityConnectionTestCheckResponse(
        String code, String label, String status, String detail) {}
