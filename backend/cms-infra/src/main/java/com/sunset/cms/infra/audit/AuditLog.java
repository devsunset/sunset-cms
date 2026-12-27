package com.sunset.cms.infra.audit;

import java.time.OffsetDateTime;
import lombok.Getter;
import lombok.Setter;

/**
 * {@code cms_audit_log} 테이블과 매핑되는 감사 로그 DTO.
 * <p>사용자/역할, HTTP 요청 정보, 비즈니스 액션, 성공 여부, 에러 코드·메시지,
 * 서버 예외 stackTrace, traceId, 실행 시간(ms) 등을 담는다.</p>
 */
@Getter
@Setter
/**
 * AuditLog 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public class AuditLog {
    private Long id;
    private String userId;
    private String username;
    /**
     * 조인된 {@code cms_user.username}(없으면 {@code userid}, 없으면 감사 스냅샷 {@code al.username}).
     * SQL 별칭 {@code cms_username}.
     */
    private String cmsUsername;
    private String role;
    /**
     * 역할 코드({@link #role})에 대한 화면 표시명. SELECT에서 CASE로 계산(추후 공통코드 조인으로 대체 가능).
     */
    private String roleDisplayLabel;
    private String actionType;
    private String resourceType;
    private Long resourceId;
    private String resourceSlug;
    private String requestUri;
    private String httpMethod;
    private String clientIp;
    private String userAgent;
    private boolean success;
    private Integer responseStatus;
    private String errorCode;
    private String errorMessage;
    private String stackTrace;
    private String traceId;
    private Long elapsedMs;
    /** 컨트롤러 진입 시각(UTC). */
    private OffsetDateTime createdAt;
    /** 컨트롤러 종료 시각(UTC). 단일 INSERT이나 요청 시작·종료 시각을 구분해 둔다. */
    private OffsetDateTime updatedAt;
    /** 요청 스냅샷(JSON 텍스트, 마스킹·길이 제한). 설정으로 비활성 시 null. */
    private String requestSnapshot;
    /** 응답 스냅샷(JSON 텍스트, 마스킹·길이 제한). 설정으로 비활성 시 null. */
    private String responseSnapshot;
    /**
     * 접근 로그(로그인/로그아웃)에서만 쓰는 파생값.
     * - LOGIN / LOGOUT
     */
    private String accessEventType;
    /**
     * 접근 로그(로그인)에서만 쓰는 파생값. request_snapshot의 force=true 기반.
     */
    private Boolean loginForced;

    /** 목록 조회 시 SELECT에서 계산한 표시 번호(ROW_NUMBER 등). DB 컬럼 아님. */
    private Long listNo;
}
