package com.sunset.cms.author.content.content.dto.request;

import jakarta.validation.constraints.Size;

/** 잠금 하트비트·해제 요청. 획득 시 받은 토큰을 그대로 돌려보낸다. */
public record ContentLockTokenRequest(
        @Size(max = 128, message = "잠금 토큰이 너무 깁니다.")
        String lockToken) {
}
