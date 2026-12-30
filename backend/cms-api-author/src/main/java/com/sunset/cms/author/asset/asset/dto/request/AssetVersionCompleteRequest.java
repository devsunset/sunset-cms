package com.sunset.cms.author.asset.asset.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/**
 * AssetVersionCompleteRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AssetVersionCompleteRequest(
        @NotNull(message = "versionNo는 필수입니다.")
        @Positive(message = "versionNo는 양수여야 합니다.")
        Integer versionNo,

        @NotBlank(message = "fileKey는 필수입니다.")
        @Size(max = 2000, message = "fileKey가 너무 깁니다.")
        String fileKey,

        @NotBlank(message = "originalName은 필수입니다.")
        @Size(max = 255, message = "originalName은 255자 이하여야 합니다.")
        String originalName,

        @NotBlank(message = "mimeType은 필수입니다.")
        @Size(max = 100, message = "mimeType은 100자 이하여야 합니다.")
        String mimeType,

        @NotNull(message = "fileSize는 필수입니다.")
        @Positive(message = "fileSize는 양수여야 합니다.")
        Long fileSize,

        Integer width,
        Integer height,

        @Size(max = 64, message = "checksumSha256는 64자 이하여야 합니다.")
        String checksumSha256,

        String comment,

        Boolean makeCurrent,

        // 현재 버전으로 반영 시 비동기 WebP 파생 생성 여부. 기본 {@code null}/{@code false}.
        Boolean saveWebpDerivative
) {}
