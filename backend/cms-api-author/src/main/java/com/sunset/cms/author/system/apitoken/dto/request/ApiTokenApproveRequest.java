package com.sunset.cms.author.system.apitoken.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.util.List;

/** 신청 승인 입력. 비우면 신청한 권한 범위와 기간 그대로 발급한다. */
public record ApiTokenApproveRequest(
        @Size(max = 5) List<String> scopes,
        @Min(1) @Max(730) Integer expiryDays,
        @Size(max = 1000) String note) {
}
