package com.sunset.cms.common.exception;

import com.sunset.cms.common.dto.response.ApiResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import jakarta.validation.ConstraintViolationException;
import java.util.Map;
import java.util.stream.Collectors;

@RestControllerAdvice
@Slf4j
public class GlobalExceptionHandler {

    /** 비즈니스 규칙 위반. WARN 로그만 남기고 클라이언트에는 코드·메시지를 반환합니다. */
    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ApiResponse<Void>> handleBusinessException(BusinessException ex) {
        ErrorCode errorCode = ex.getErrorCode();
        if (errorCode == null) {
            errorCode = ErrorCode.INTERNAL_ERROR;
        }
        // 예상 가능한 클라이언트 입력 오류(COM-002 등)는 DEBUG로 낮춰 로그 노이즈를 줄인다.
        if (errorCode == ErrorCode.INVALID_INPUT) {
            if (log.isDebugEnabled()) {
                log.debug("Business exception: code={}, message={}", errorCode.getCode(), ex.getMessage());
            }
        } else {
            // 그 외 비즈니스 예외는 운영 추적을 위해 WARN 유지(스택 트레이스 미출력)
            log.warn("Business exception: code={}, message={}", errorCode.getCode(), ex.getMessage());
        }
        return ResponseEntity
                .status(errorCode.getHttpStatus().value())
                .body(ApiResponse.error(errorCode.getCode(), ex.getMessage()));
    }

    /** {@code @Valid} 실패 시 필드별 메시지를 {@code errors} 맵에 담아 반환합니다. */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiResponse<Map<String, String>>> handleValidationException(
            MethodArgumentNotValidException ex) {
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
        log.warn("Validation exception: {}", maskSensitive(errors));
        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.error(ErrorCode.INVALID_INPUT.getCode(), "입력값 검증에 실패했습니다.", errors));
    }

    /** 메서드 파라미터 등에 붙은 Bean Validation 위반. */
    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ApiResponse<Map<String, String>>> handleConstraintViolation(ConstraintViolationException ex) {
        Map<String, String> errors = ex.getConstraintViolations().stream()
                .collect(Collectors.toMap(
                        v -> v.getPropertyPath() != null ? v.getPropertyPath().toString() : "invalid",
                        v -> v.getMessage() != null ? v.getMessage() : "유효하지 않은 값",
                        (a, b) -> a
                ));
        log.warn("Constraint violation: {}", maskSensitive(errors));
        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.error(ErrorCode.INVALID_INPUT.getCode(), "파라미터 검증에 실패했습니다.", errors));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ApiResponse<Void>> handleIllegalArgument(IllegalArgumentException ex) {
        log.warn("Illegal argument: {}", ex.getMessage());
        String message = ex.getMessage() != null && !ex.getMessage().isBlank()
                ? ex.getMessage() : ErrorCode.INVALID_INPUT.getMessage();
        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.error(ErrorCode.INVALID_INPUT.getCode(), message));
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiResponse<Void>> handleAccessDenied(AccessDeniedException ex) {
        Authentication currentAuthentication = SecurityContextHolder.getContext().getAuthentication();
        if (currentAuthentication == null || currentAuthentication instanceof AnonymousAuthenticationToken) {
            log.warn("Access denied (unauthenticated): {}", ex.getMessage());
            return ResponseEntity
                    .status(HttpStatus.UNAUTHORIZED)
                    .body(ApiResponse.error(ErrorCode.UNAUTHORIZED.getCode(), ErrorCode.UNAUTHORIZED.getMessage()));
        }
        log.warn("Access denied: {}", ex.getMessage());
        return ResponseEntity
                .status(HttpStatus.FORBIDDEN)
                .body(ApiResponse.error(ErrorCode.ACCESS_DENIED.getCode(), ErrorCode.ACCESS_DENIED.getMessage()));
    }

    /**
     * 클라이언트 입력 형식 오류(타입 불일치·필수 파라미터 누락·깨진 JSON·멀티파트 오류)는
     * 500이 아니라 400으로 응답합니다. 이 핸들러가 없으면 아래 포괄 {@code Exception}
     * 핸들러로 떨어져 잘못된 입력이 내부 오류로 보고됩니다(8단계 API 전수 QA에서 발견).
     * 깨진 JSON은 감사 어드바이스가 있는 author에서는 그쪽(HIGHEST_PRECEDENCE)이 먼저 처리하고,
     * 감사 비활성인 publish에서는 이 핸들러가 처리합니다.
     */
    @ExceptionHandler({
            MethodArgumentTypeMismatchException.class,
            MissingServletRequestParameterException.class,
            MissingServletRequestPartException.class,
            HttpMessageNotReadableException.class,
            MultipartException.class
    })
    public ResponseEntity<ApiResponse<Void>> handleBadRequest(Exception ex) {
        log.warn("Bad request: {}: {}", ex.getClass().getSimpleName(), ex.getMessage());
        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.error(ErrorCode.INVALID_INPUT.getCode(), ErrorCode.INVALID_INPUT.getMessage()));
    }

    /** 존재하지 않는 경로. 포괄 핸들러로 떨어져 500이 되지 않게 404로 응답합니다. */
    @ExceptionHandler({NoResourceFoundException.class, NoHandlerFoundException.class})
    public ResponseEntity<ApiResponse<Void>> handleNotFound(Exception ex) {
        log.warn("Not found: {}", ex.getMessage());
        return ResponseEntity
                .status(HttpStatus.NOT_FOUND)
                .body(ApiResponse.error(
                        ErrorCode.RESOURCE_NOT_FOUND.getCode(), ErrorCode.RESOURCE_NOT_FOUND.getMessage()));
    }

    /** 지원하지 않는 HTTP 메서드(405)·미디어 타입(415)·업로드 크기 초과(413). */
    @ExceptionHandler({
            HttpRequestMethodNotSupportedException.class,
            HttpMediaTypeNotSupportedException.class,
            MaxUploadSizeExceededException.class
    })
    public ResponseEntity<ApiResponse<Void>> handleUnsupported(Exception ex) {
        HttpStatus status = ex instanceof HttpRequestMethodNotSupportedException
                ? HttpStatus.METHOD_NOT_ALLOWED
                : ex instanceof MaxUploadSizeExceededException
                        ? HttpStatus.CONTENT_TOO_LARGE
                        : HttpStatus.UNSUPPORTED_MEDIA_TYPE;
        log.warn("Unsupported request: {}: {}", ex.getClass().getSimpleName(), ex.getMessage());
        return ResponseEntity
                .status(status)
                .body(ApiResponse.error(ErrorCode.INVALID_INPUT.getCode(), ErrorCode.INVALID_INPUT.getMessage()));
    }

    /**
     * 위에서 처리하지 못한 모든 예외의 최종 안전망입니다. ERROR 로그에 스택을 남기고
     * 클라이언트에는 {@link ErrorCode#INTERNAL_ERROR} 메시지만 내려갑니다.
     */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<Void>> handleException(Exception ex) {
        log.error("Unexpected exception", ex);
        return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(ApiResponse.error(ErrorCode.INTERNAL_ERROR.getCode(), ErrorCode.INTERNAL_ERROR.getMessage()));
    }

    private Map<String, String> maskSensitive(Map<String, String> source) {
        if (source == null) return Map.of();
        return source.entrySet().stream()
                .collect(Collectors.toMap(
                        Map.Entry::getKey,
                        e -> maskValue(e.getKey(), e.getValue())
                ));
    }

    private String maskValue(String field, String value) {
        if (value == null) {
            return null;
        }
        String key = field != null ? field.toLowerCase() : "";
        if (key.contains("password")) {
            return "*****";
        }
        if (key.contains("token") || key.contains("authorization")) {
            return "*****";
        }
        if (key.contains("email")) {
            return "***@***";
        }
        if (key.contains("phone") || key.contains("tel") || key.contains("mobile")) {
            return "********";
        }
        return value;
    }
}
