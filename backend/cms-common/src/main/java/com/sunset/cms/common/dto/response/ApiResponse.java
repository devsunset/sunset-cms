package com.sunset.cms.common.dto.response;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.LocalDateTime;

/**
 * ApiResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiResponse<T>(
        boolean success,
        String code,
        String message,
        T data,
        LocalDateTime timestamp
) {

    /** 성공 응답의 {@link #code()} 값 — 프론트·문서와 맞춘 고정 문자열. */
    public static final String CODE_SUCCESS = "SUCCESS";

    /** 데이터 페이로드와 기본 성공 메시지. */
    public static <T> ApiResponse<T> ok(T data) {
        return new ApiResponse<>(true, CODE_SUCCESS, "요청이 성공했습니다.", data, LocalDateTime.now());
    }

    /** 데이터 + 커스텀 성공 메시지. */
    public static <T> ApiResponse<T> ok(T data, String message) {
        return new ApiResponse<>(true, CODE_SUCCESS, message, data, LocalDateTime.now());
    }

    /** 본문 없이 성공만 알릴 때. */
    public static ApiResponse<Void> ok() {
        return new ApiResponse<>(true, CODE_SUCCESS, "요청이 성공했습니다.", null, LocalDateTime.now());
    }

    /** 실패 응답. {@code data} 없음. */
    public static <T> ApiResponse<T> error(String code, String message) {
        return new ApiResponse<>(false, code, message, null, LocalDateTime.now());
    }

    /** 검증 오류처럼 추가 페이로드(필드별 오류 맵 등)가 필요할 때. */
    public static <T> ApiResponse<T> error(String code, String message, T data) {
        return new ApiResponse<>(false, code, message, data, LocalDateTime.now());
    }
}
