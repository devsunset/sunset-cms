package com.sunset.cms.infra.audit;

import java.time.OffsetDateTime;
import lombok.Getter;
import lombok.Setter;

/**
 * 관리 화면 등에서 감사 로그를 <b>조건 검색</b>할 때 MyBatis 매퍼에 넘기는 바인딩 파라미터입니다.
 *
 * <p>문자열 필드는 SQL에서 {@code ILIKE '%값%'} 형태(대소문자 무시 부분 일치)로 매핑되는 경우가 많습니다.
 * 실제 WHERE 절은 {@code AuditLogMapper.xml}을 확인하세요.</p>
 */
@Getter
@Setter
/**
 * AuditLogParams 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public final class AuditLogParams {

    private Long id;
    private String userId;
    /**
     * 접근 로그 전용 필터:
     * - {@code LOGIN}: 일반 로그인
     * - {@code LOGOUT}: 로그아웃
     * - {@code FORCED_LOGIN}: 강제 로그인
     */
    private String accessType;
    private String usernameContains;
    /** {@code cms_user.username} 기준 부분 일치 (JOIN·COALESCE). */
    private String cmsUsernameContains;
    private String role;
    private String actionType;
    private String resourceType;
    private Long resourceId;
    private String resourceSlugContains;
    private String requestUriContains;
    private String httpMethod;
    private String clientIpContains;
    private String userAgentContains;
    private Boolean success;
    private Integer responseStatus;
    private String traceIdContains;
    private String errorCodeContains;
    private String errorMessageContains;
    private OffsetDateTime createdFrom;
    private OffsetDateTime createdTo;
    private String sortBy;
    private String sortDir;
    /**
     * 조회 범위: {@code WORK}(로그인·로그아웃 제외), {@code ACCESS}(로그인·로그아웃만), {@code null}(전체).
     */
    private String auditScope;
    private int offset;
    private int limit;
}
