package com.sunset.cms.author.assets.category.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * AssetCategoryUpsertRequest 레코드.
 *
 * code는 대문자 영문으로 시작하는 영문/숫자/밑줄만 허용한다(DB CHECK와 동일).
 * 서비스에서 trim·대문자 정규화 후 중복을 검사한다.
 */
public record AssetCategoryUpsertRequest(
        @NotBlank
        @Size(max = 50)
        @Pattern(regexp = "^[A-Za-z][A-Za-z0-9_]{0,49}$",
                message = "분류 코드는 영문으로 시작하고 영문/숫자/밑줄만 사용할 수 있습니다.")
        String code,
        @NotBlank @Size(max = 100) String name,
        @Size(max = 500) String description,
        @Min(0) @Max(9999) Integer sortOrder,
        Boolean active) {}
