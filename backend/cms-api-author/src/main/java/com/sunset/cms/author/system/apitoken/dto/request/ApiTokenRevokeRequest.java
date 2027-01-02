package com.sunset.cms.author.system.apitoken.dto.request;

import jakarta.validation.constraints.Size;

/** 토큰 회수 입력. 사유는 선택이며 이력에 남는다. */
public record ApiTokenRevokeRequest(@Size(max = 500) String reason) {
}
