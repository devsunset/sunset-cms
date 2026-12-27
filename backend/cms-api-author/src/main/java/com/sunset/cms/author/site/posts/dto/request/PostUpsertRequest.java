package com.sunset.cms.author.site.posts.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
/**
 * PostUpsertRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record PostUpsertRequest(
        @NotNull Long groupId,
        @NotBlank @Size(max = 200) String title,
        @NotBlank String bodyHtml,
        @NotBlank @Size(max = 20) String status,
        OffsetDateTime exposeFrom,
        OffsetDateTime exposeTo,
        Boolean active) {}
