package com.sunset.cms.author.asset.asset.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;

/**
 * AssetUpdateRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AssetUpdateRequest(
        @NotBlank @Size(max = 500, message = "alt_text는 500자 이내여야 합니다.")
        String altText,
        @Size(max = 500, message = "title은 500자 이내여야 합니다.")
        String title,
        String description,
        List<String> tags,
        String checksumSha256,
        Map<String, Object> technicalMetadata,
        @Size(max = 255, message = "creatorTool은 255자 이내여야 합니다.")
        String creatorTool,
        String approvalStatus,
        String processingState,
        Map<String, Object> customMetadata,
        // 지정할 자산 분류 ID. null이면 기존 분류 유지(clearCategory가 true면 해제).
        Long categoryId,
        Boolean clearCategory
) {}
