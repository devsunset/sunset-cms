package com.sunset.cms.author.site.geo.exception;

import org.springframework.http.HttpStatus;

/**
 * GEO 전용 오류 코드 예외.
 *
 * <p>공통 {@code ErrorCode}(cms-common)는 다른 담당 소유라 건드리지 않고,
 * GEO 계약에서 구분이 필요한 오류(AI 미설정·토큰 한도·승인 반영 불가 등)를
 * 이 예외와 {@link GeoExceptionHandler}로 명확한 코드와 함께 반환한다.</p>
 */
public class GeoApiException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    private final HttpStatus httpStatus;
    private final String code;

    public GeoApiException(HttpStatus httpStatus, String code, String message) {
        super(message);
        this.httpStatus = httpStatus;
        this.code = code;
    }

    public HttpStatus getHttpStatus() {
        return httpStatus;
    }

    public String getCode() {
        return code;
    }

    /** AI 제공자 미설정: 가짜 생성을 만들지 않고 명확히 거부한다. */
    public static GeoApiException aiNotConfigured() {
        return new GeoApiException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "GEO-AI-001",
                "AI 제공자가 설정되지 않았습니다. CMS_AI_BASE_URL/CMS_AI_API_KEY/CMS_AI_MODEL 환경 변수를 설정하세요.");
    }

    /** 월 토큰 한도 초과. */
    public static GeoApiException aiTokenLimitExceeded(long used, long limit) {
        return new GeoApiException(
                HttpStatus.TOO_MANY_REQUESTS,
                "GEO-AI-002",
                "이번 달 AI 토큰 한도를 초과했습니다. 사용 " + used + " / 한도 " + limit);
    }

    /** AI 제공자 호출 실패(키·응답 본문은 메시지에 포함하지 않는다). */
    public static GeoApiException aiProviderFailed(String detail) {
        return new GeoApiException(
                HttpStatus.BAD_GATEWAY,
                "GEO-AI-003",
                "AI 제공자 호출에 실패했습니다." + (detail == null || detail.isBlank() ? "" : " " + detail));
    }

    /** 승인 반영 불가(발행 중 콘텐츠 등 안전한 반영 위치가 없음). */
    public static GeoApiException aiApplyBlocked(String message) {
        return new GeoApiException(HttpStatus.CONFLICT, "GEO-AI-004", message);
    }

    /** 승인 대기 상태가 아닌 생성물에 대한 승인/반려 시도. */
    public static GeoApiException aiNotPending(String status) {
        return new GeoApiException(
                HttpStatus.CONFLICT,
                "GEO-AI-005",
                "승인 대기(PENDING_APPROVAL) 상태가 아닙니다. 현재 상태: " + status);
    }

    /** FAQ 생성 결과를 구조화할 수 없음. */
    public static GeoApiException aiFaqUnparsable() {
        return new GeoApiException(
                HttpStatus.UNPROCESSABLE_CONTENT,
                "GEO-AI-006",
                "FAQ 생성 결과를 질문/답변 쌍으로 해석할 수 없어 반영하지 않았습니다. 반려 후 다시 생성하세요.");
    }
}
