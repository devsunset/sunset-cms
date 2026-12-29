package com.sunset.cms.infra.audit;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.dto.response.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.reflect.MethodSignature;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.lang.reflect.Method;
import java.lang.reflect.Parameter;

/**
 * {@link org.springframework.web.bind.annotation.RestController} 빈의 메서드 실행을 가로채
 * 성공/실패·소요 시간·요청/응답 스냅샷을 {@link AuditService}로 넘깁니다.
 * <p><b>활성 조건:</b> {@code cms.audit.enabled=true} 일 때만 빈이 등록됩니다(Publish 프로필에서는 보통 끕니다).</p>
 * <p><b>제외:</b> {@link com.sunset.cms.common.audit.NoAudit}가 붙은 메서드, SpringDoc 패키지는 포인트컷에서 제외합니다.</p>
 * <p><b>주의:</b> 모든 API를 감사하면 트래픽·DB 부하가 커질 수 있어 운영 정책에 맞게 조정하세요.</p>
 */
@Aspect
@Component
@ConditionalOnProperty(name = "cms.audit.enabled", havingValue = "true", matchIfMissing = false)
@RequiredArgsConstructor
/**
 * AuditAspect 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public class AuditAspect {

    private final AuditService auditService;
    private final AuditHttpSnapshotBuilder snapshotBuilder;

    @Around("within(@org.springframework.web.bind.annotation.RestController *) && "
            + "!@annotation(com.sunset.cms.common.audit.NoAudit) && "
            + "!within(org.springdoc..*)")
    public Object aroundController(ProceedingJoinPoint pjp) throws Throwable {
        long start = System.currentTimeMillis();
        MethodSignature signature = (MethodSignature) pjp.getSignature();
        Method method = signature.getMethod();
        Class<?> controllerClass = method.getDeclaringClass();

        String controllerName = controllerClass.getSimpleName();
        String resourceType = controllerName.endsWith("Controller")
                ? controllerName.substring(0, controllerName.length() - "Controller".length()).toUpperCase()
                : controllerName.toUpperCase();

        ResourceIdAndSlug resource = extractResourceIdAndSlug(method, pjp.getArgs());
        HttpServletRequest request = currentRequest();
        AuditService.AuditActorSnapshot actorSnapshot = AuditService.captureActorSnapshot();

        Object result;
        try {
            result = pjp.proceed();
            long elapsed = System.currentTimeMillis() - start;
            String reqSnap = buildRequestSnapshotIfPossible(request);
            String resSnap = snapshotBuilder.buildResponseSnapshot(result);
            ResponseOutcome outcome = resolveOutcomeFromReturn(result);
            auditService.audit(new AuditService.AuditEvent(
                    buildActionName(method),
                    resourceType,
                    resource.id(),
                    resource.slug(),
                    outcome.success(),
                    null,
                    outcome.errorCode(),
                    outcome.errorMessage(),
                    start,
                    elapsed,
                    outcome.responseStatus(),
                    reqSnap,
                    resSnap,
                    actorSnapshot));
            return result;
        } catch (Throwable ex) {
            long elapsed = System.currentTimeMillis() - start;
            String reqSnap = buildRequestSnapshotIfPossible(request);
            int status = extractHttpStatus(ex);
            auditService.audit(new AuditService.AuditEvent(
                    buildActionName(method),
                    resourceType,
                    resource.id(),
                    resource.slug(),
                    false,
                    ex,
                    null,
                    null,
                    start,
                    elapsed,
                    status,
                    reqSnap,
                    null,
                    actorSnapshot));
            throw ex;
        }
    }

    private String buildRequestSnapshotIfPossible(HttpServletRequest request) {
        if (request == null) {
            return null;
        }
        return snapshotBuilder.buildRequestSnapshot(request);
    }

    private static HttpServletRequest currentRequest() {
        RequestAttributes attrs = RequestContextHolder.getRequestAttributes();
        if (!(attrs instanceof ServletRequestAttributes sra)) {
            return null;
        }
        return sra.getRequest();
    }

    /**
     * @PathVariable 이 붙은 인자에서 resource_id(Long/Integer) 또는 resource_slug(String) 추출.
     */
    private ResourceIdAndSlug extractResourceIdAndSlug(Method method, Object[] args) {
        if (args == null) {
            return new ResourceIdAndSlug(null, null);
        }

        Parameter[] params = method.getParameters();
        Long idFromPath = null;
        String slugFromPath = null;

        for (int i = 0; i < params.length && i < args.length; i++) {
            if (params[i].getAnnotation(PathVariable.class) == null) {
                continue;
            }
            Object value = args[i];
            if (idFromPath == null) {
                idFromPath = toLongOrNull(value);
            }
            if (slugFromPath == null) {
                slugFromPath = toNonBlankStringOrNull(value);
            }
        }

        return new ResourceIdAndSlug(idFromPath, slugFromPath);
    }

    private record ResourceIdAndSlug(Long id, String slug) {}

    private String buildActionName(Method method) {
        return method.getDeclaringClass().getSimpleName() + "#" + method.getName();
    }

    private int extractHttpStatus(Throwable ex) {
        if (ex instanceof BusinessException be) {
            ErrorCode errorCode = be.getErrorCode();
            return errorCode != null ? errorCode.getHttpStatus().value() : HttpStatus.INTERNAL_SERVER_ERROR.value();
        }
        return HttpStatus.INTERNAL_SERVER_ERROR.value();
    }

    private ResponseOutcome resolveOutcomeFromReturn(Object returnValue) {
        if (returnValue instanceof org.springframework.http.ResponseEntity<?> re) {
            int status = re.getStatusCode().value();
            Object body = re.getBody();
            if (body instanceof ApiResponse<?> ar && !ar.success()) {
                return new ResponseOutcome(false, status, ar.code(), ar.message());
            }
            return new ResponseOutcome(status < 400, status, null, null);
        }
        return new ResponseOutcome(true, 200, null, null);
    }

    private record ResponseOutcome(boolean success, int responseStatus, String errorCode, String errorMessage) {}

    private Long toLongOrNull(Object value) {
        if (value instanceof Long l) {
            return l;
        }
        if (value instanceof Integer intVal) {
            return intVal.longValue();
        }
        return null;
    }

    private String toNonBlankStringOrNull(Object value) {
        if (!(value instanceof String s)) {
            return null;
        }
        if (s.isBlank()) {
            return null;
        }
        return s;
    }
}
