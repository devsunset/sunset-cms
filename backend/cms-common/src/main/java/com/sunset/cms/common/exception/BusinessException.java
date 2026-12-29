package com.sunset.cms.common.exception;

/**
 * BusinessException 클래스.
 *
 * 오류 코드와 예외 전파 규약을 정의하는 예외 처리 구성 요소이다.
 * 클라이언트 응답 형식과 서버 내부 원인(cause) 보존 정책을 함께 관리한다.
 */
public class BusinessException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    private final ErrorCode errorCode;

    /** 기본 메시지는 {@link ErrorCode#getMessage()}와 동일합니다. */
    public BusinessException(ErrorCode errorCode) {
        super(errorCode.getMessage());
        this.errorCode = errorCode;
    }

    public BusinessException(ErrorCode errorCode, String message) {
        super(message);
        this.errorCode = errorCode;
    }

    public BusinessException(ErrorCode errorCode, Throwable cause) {
        super(errorCode.getMessage(), cause);
        this.errorCode = errorCode;
    }

    public BusinessException(ErrorCode errorCode, String message, Throwable cause) {
        super(message, cause);
        this.errorCode = errorCode;
    }

    public ErrorCode getErrorCode() {
        return errorCode;
    }
}
