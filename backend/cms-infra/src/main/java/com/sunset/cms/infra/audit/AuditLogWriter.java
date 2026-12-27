package com.sunset.cms.infra.audit;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.dao.DataAccessException;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

/**
 * {@link AuditLog} 레코드를 DB에 INSERT 합니다. <b>요청 스레드를 막지 않기 위해</b>
 * {@link org.springframework.scheduling.annotation.Async} 메서드로 실행합니다.
 * <p>INSERT 실패 시에도 본 비즈니스 요청은 성공시키기 위해 예외를 삼키고 경고 로그만 남깁니다(감사는 best-effort).</p>
 * <p>실행 스레드는 {@link com.sunset.cms.infra.config.AsyncConfig}에서 설정한 가상 스레드 실행기를 사용합니다.</p>
 */
@Component
@ConditionalOnProperty(name = "cms.audit.enabled", havingValue = "true", matchIfMissing = false)
@RequiredArgsConstructor
@Slf4j
/**
 * AuditLogWriter 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public class AuditLogWriter {

    private final AuditLogMapper auditLogMapper;

    @Async
    public void write(AuditLog auditLog) {
        try {
            auditLogMapper.insert(auditLog);
        } catch (DataAccessException e) {
            log.warn("감사 로그 INSERT 실패 (본 요청에는 영향 없음): traceId={}, action={}", auditLog.getTraceId(), auditLog.getActionType(), e);
        }
    }
}
