package com.sunset.cms.author.site.posts.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
/**
 * PostGroupUpsertRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record PostGroupUpsertRequest(
        @NotBlank
                @Size(max = 50)
                @Pattern(regexp = "^[A-Z]+$", message = "그룹 코드는 영문 대문자만 입력할 수 있습니다.")
                String groupCode,
        @NotBlank @Size(max = 100) String groupName,
        @Size(max = 300) String description,
        Integer sortOrder,
        Boolean active) {}
