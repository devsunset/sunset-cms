package com.sunset.cms.author.system.setting.dto.request;

import jakarta.validation.constraints.NotNull;

/** 기능 토글 변경 요청. */
public record SiteFeatureUpdateRequest(
        @NotNull(message = "켜짐/꺼짐 값을 지정해 주세요.") Boolean enabled) {
}
