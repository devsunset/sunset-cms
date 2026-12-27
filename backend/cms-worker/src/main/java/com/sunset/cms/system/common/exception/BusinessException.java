package com.sunset.cms.system.common.exception;

/**
 * BusinessException 클래스.
 *
 * 오류 코드와 예외 전파 규약을 정의하는 예외 처리 구성 요소이다.
 * 클라이언트 응답 형식과 서버 내부 원인(cause) 보존 정책을 함께 관리한다.
 */
public class BusinessException extends RuntimeException {

    private final ErrorCode errorCode;

    /**
     * 기본 메시지는 {@link ErrorCode#getMessage()} 를 사용한다.
     *
     * @param errorCode 오류 코드
     */
    public BusinessException(ErrorCode errorCode) {
        super(errorCode.getMessage());
        this.errorCode = errorCode;
    }

    /**
     * 상세 메시지를 덮어쓴다.
     *
     * @param errorCode 오류 코드
     * @param message 사용자/로그용 메시지
     */
    public BusinessException(ErrorCode errorCode, String message) {
        super(message);
        this.errorCode = errorCode;
    }

    /**
     * 원인 예외를 래핑한다. 메시지는 {@link ErrorCode#getMessage()}.
     *
     * @param errorCode 오류 코드
     * @param cause 원인
     */
    public BusinessException(ErrorCode errorCode, Throwable cause) {
        super(errorCode.getMessage(), cause);
        this.errorCode = errorCode;
    }

    /**
     * 사용자 메시지와 원인을 모두 지정한다.
     *
     * @param errorCode 오류 코드
     * @param message 상세 메시지
     * @param cause 원인
     */
    public BusinessException(ErrorCode errorCode, String message, Throwable cause) {
        super(message, cause);
        this.errorCode = errorCode;
    }

    /**
     * @return 이 예외에 연결된 {@link ErrorCode}
     */
    public ErrorCode getErrorCode() {
        return errorCode;
    }
}
