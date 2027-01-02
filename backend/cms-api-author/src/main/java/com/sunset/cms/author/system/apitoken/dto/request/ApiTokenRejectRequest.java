package com.sunset.cms.author.system.apitoken.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** 신청 반려 입력. 반려 사유는 필수다. */
public record ApiTokenRejectRequest(
        @NotBlank(message = "반려 사유를 입력하세요.")
        @Size(max = 1000, message = "반려 사유는 1000자 이하여야 합니다.")
        String reason) {
}
