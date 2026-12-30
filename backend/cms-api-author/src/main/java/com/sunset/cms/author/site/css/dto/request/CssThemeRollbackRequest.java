package com.sunset.cms.author.site.css.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

/**
 * CSS 테마 롤백 입력. expectedVersion은 롤백을 결정할 때 본 현재
 * version이며, 그 사이 다른 수정이 있었으면 서버가 409로 거부한다.
 */
public record CssThemeRollbackRequest(
        @NotNull(message = "expectedVersion은 필수입니다. 테마를 다시 불러온 뒤 롤백해 주세요.")
        @Positive Integer expectedVersion) {}
