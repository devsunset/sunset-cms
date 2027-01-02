package com.sunset.cms.author.system.identity.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** OIDC 콜백 후 발급된 일회용 티켓을 세션으로 교환하는 요청. */
public record SsoTicketExchangeRequest(@NotBlank @Size(max = 200) String ticket) {}
