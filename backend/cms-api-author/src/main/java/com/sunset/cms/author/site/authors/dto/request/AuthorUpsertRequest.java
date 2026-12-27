package com.sunset.cms.author.site.authors.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
/**
 * AuthorUpsertRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record AuthorUpsertRequest(
        @NotBlank @Size(max = 100) String displayName,
        @Size(max = 120) String organization,
        @Size(max = 120) String positionName,
        String bio,
        @Size(max = 500) String profileImageUrl,
        Boolean active) {}
