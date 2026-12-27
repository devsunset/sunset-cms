package com.sunset.cms.author.auth.dto.request;

import com.sunset.cms.common.validation.PasswordNotContainUsername;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * LoginRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
@PasswordNotContainUsername
public record LoginRequest(
        @NotBlank(message = "사용자ID는 필수입니다.") String userId,
        @NotBlank(message = "비밀번호는 필수입니다.")
        @Size(max = 200, message = "비밀번호가 너무 깁니다.")
        String password,
        /** 기존 로그인 세션이 있어도 강제 로그인(기존 세션 무효화 후 로그인) */
        Boolean force
) {}
