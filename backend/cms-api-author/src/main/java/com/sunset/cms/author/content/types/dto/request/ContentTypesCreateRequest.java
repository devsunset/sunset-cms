package com.sunset.cms.author.content.types.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;
/**
 * ContentTypesCreateRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record ContentTypesCreateRequest(
        @NotBlank @Size(max = 255) String name,

        String description,

        @NotBlank
        @Pattern(regexp = "^(DRAFT|ACTIVE|INACTIVE)$", message = "status는 DRAFT, ACTIVE, INACTIVE 중 하나여야 합니다.")
        String status,

        @NotNull @Valid List<ContentTypesBlockWriteRequest> blocks) {}
