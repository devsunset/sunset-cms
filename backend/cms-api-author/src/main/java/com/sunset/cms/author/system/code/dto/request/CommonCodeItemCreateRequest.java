package com.sunset.cms.author.system.code.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
/**
 * CommonCodeItemCreateRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record CommonCodeItemCreateRequest(
        @NotNull Long groupId,
        Long parentId,
        @NotBlank String code,
        @NotBlank String name,
        @NotBlank String description,
        String attr1,
        String attr2,
        String attr3,
        String attr4,
        String attr5,
        String attr6,
        String attr7,
        Boolean enabled,
        Boolean systemOnly) {
}

