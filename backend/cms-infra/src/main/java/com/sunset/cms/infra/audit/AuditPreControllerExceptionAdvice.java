package com.sunset.cms.infra.audit;

import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.common.exception.ErrorCode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.Map;
import java.util.stream.Collectors;

/**
 * 컨트롤러 메서드 호출 <b>이전</b>(JSON 파싱/바인딩/검증 단계)에서 터지는 예외는 {@link AuditAspect}가 잡지 못하므로,
 * 여기에서 audit_log에 남긴다.
 *
 * - 예: {@link HttpMessageNotReadableException} (깨진 JSON)
 * - 예: {@link MethodArgumentNotValidException} (@Valid 바인딩 실패)
 * - 예: {@link ConstraintViolationException} (파라미터 제약 위반)
 */
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
@ConditionalOnProperty(name = "cms.audit.enabled", havingValue = "true", matchIfMissing = false)
@RequiredArgsConstructor
@Slf4j
public class AuditPreControllerExceptionAdvice {

    private final AuditService auditService;
    private final AuditHttpSnapshotBuilder snapshotBuilder;

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiResponse<Void>> handleNotReadable(HttpMessageNotReadableException ex, HttpServletRequest request) {
        audit(request, ex, HttpStatus.BAD_REQUEST.value(), "REQUEST_BODY_INVALID_JSON");
        // GlobalExceptionHandler의 폴백(500)로 내려가면 UX/디버깅 모두 불리하므로 400으로 명확히 응답한다.
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.error(ErrorCode.INVALID_INPUT.getCode(), "요청 본문(JSON)을 해석할 수 없습니다."));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiResponse<Map<String, String>>> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex, HttpServletRequest request) {
        audit(request, ex, HttpStatus.BAD_REQUEST.value(), "REQUEST_VALIDATION_FAILED");
        Map<String, String> errors = ex.getBindingResult().getFieldErrors().stream()
                .collect(Collectors.toMap(
                        FieldError::getField,
                        fe -> fe.getDefaultMessage() != null ? fe.getDefaultMessage() : "유효하지 않은 값",
                        (a, b) -> a
                ));
        // 클래스 단위 제약(예: 비밀번호에 아이디 포함)은 필드 오류가 아니라 전역 오류라
        // 위 수집에서 빠진다. 빠지면 클라이언트에 빈 오류 맵만 가서 이유를 알 수 없다.
        ex.getBindingResult().getGlobalErrors().forEach(
                ge -> errors.putIfAbsent(
                        ge.getObjectName(),
                        ge.getDefaultMessage() != null ? ge.getDefaultMessage() : "유효하지 않은 값"));
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.error(ErrorCode.INVALID_INPUT.getCode(), "입력값 검증에 실패했습니다.", errors));
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ApiResponse<Map<String, String>>> handleConstraintViolation(
            ConstraintViolationException ex, HttpServletRequest request) {
        audit(request, ex, HttpStatus.BAD_REQUEST.value(), "REQUEST_CONSTRAINT_VIOLATION");
        Map<String, String> errors = ex.getConstraintViolations().stream()
                .collect(Collectors.toMap(
                        v -> v.getPropertyPath() != null ? v.getPropertyPath().toString() : "invalid",
                        v -> v.getMessage() != null ? v.getMessage() : "유효하지 않은 값",
                        (a, b) -> a
                ));
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.error(ErrorCode.INVALID_INPUT.getCode(), "파라미터 검증에 실패했습니다.", errors));
    }

    private void audit(HttpServletRequest request, Throwable ex, int status, String actionType) {
        try {
            long start = System.currentTimeMillis();
            String reqSnap = snapshotBuilder.buildRequestSnapshot(request);
            AuditService.AuditActorSnapshot actorSnapshot = AuditService.captureActorSnapshot();
            auditService.audit(new AuditService.AuditEvent(
                    actionType,
                    "HTTP",
                    null,
                    null,
                    false,
                    ex,
                    null,
                    null,
                    start,
                    0L,
                    status,
                    reqSnap,
                    null,
                    actorSnapshot
            ));
        } catch (RuntimeException auditEx) {
            // 감사 로그 실패로 원래 예외 처리가 깨지면 안 된다.
            log.warn("[audit] failed to write pre-controller audit: {}", auditEx.getMessage());
        }
    }
}

