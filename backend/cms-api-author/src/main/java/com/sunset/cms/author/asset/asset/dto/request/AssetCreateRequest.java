package com.sunset.cms.author.asset.asset.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;

/**
 * AssetCreateRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AssetCreateRequest(
        @NotBlank @Size(max = 500, message = "fileKey는 500자 이내여야 합니다.")
        String fileKey,
        @Size(max = 50, message = "groupCode는 50자 이내여야 합니다.")
        String groupCode,
        @Size(max = 10, message = "uploadedDate는 YYYY-MM-DD 형식이어야 합니다.")
        String uploadedDate,
        @NotBlank @Size(max = 255, message = "원본 파일명은 255자 이내여야 합니다.")
        String originalName,
        @Size(max = 500, message = "title은 500자 이내여야 합니다.")
        String title,
        String description,
        @NotBlank @Size(max = 100, message = "mimeType은 100자 이내여야 합니다.")
        String mimeType,
        @NotNull @Positive(message = "fileSize는 양수여야 합니다.")
        Long fileSize,
        Integer width,
        Integer height,
        @NotBlank @Size(max = 500, message = "alt_text는 500자 이내여야 합니다.")
        String altText,
        List<String> tags,
        String checksumSha256,
        @Size(max = 255, message = "creatorTool은 255자 이내여야 합니다.")
        String creatorTool,
        Map<String, Object> technicalMetadata,
        Map<String, Object> customMetadata,
        // {@code true}이면 비동기로 동일 폴더에 {@code {basename}.webp} 파생을 생성한다. 기본 {@code null}/{@code false}.
        Boolean saveWebpDerivative
) {}
