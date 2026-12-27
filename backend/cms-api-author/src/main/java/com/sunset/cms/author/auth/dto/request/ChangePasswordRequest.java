package com.sunset.cms.author.auth.dto.request;

import com.sunset.cms.common.validation.FinancialPassword;
import jakarta.validation.constraints.NotBlank;

/**
 * ChangePasswordRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record ChangePasswordRequest(
        @NotBlank(message = "현재 비밀번호를 입력하세요.") String currentPassword,
        @NotBlank(message = "새 비밀번호를 입력하세요.") @FinancialPassword String newPassword) {}
