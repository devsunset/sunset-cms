package com.sunset.cms.author.asset.dto.response;

import com.sunset.cms.author.asset.dto.row.AssetRow;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * AssetResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record AssetResponse(
        Long id,
        String groupCode,
        String deptCode,
        String fileKey,
        String originalName,
        String title,
        String description,
        String mimeType,
        Long fileSize,
        Integer width,
        Integer height,
        List<String> tags,
        String altText,
        String checksumSha256,
        Map<String, Object> technicalMetadata,
        LocalDateTime metadataUpdatedAt,
        String creatorTool,
        String approvalStatus,
        String processingState,
        String lastModifiedBy,
        Map<String, Object> customMetadata,
        String uploadedBy,
        LocalDate uploadedDate,
        Boolean deleted,
        LocalDateTime deletedAt,
        String deletedBy,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        Long categoryId,
        String categoryName
) {
    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static AssetResponse from(AssetRow row) {
        return row == null ? null : new AssetResponse(row.id(), row.groupCode(), row.deptCode(), row.fileKey(), row.originalName(), row.title(), row.description(), row.mimeType(), row.fileSize(), row.width(), row.height(), row.tags(), row.altText(), row.checksumSha256(), row.technicalMetadata(), row.metadataUpdatedAt(), row.creatorTool(), row.approvalStatus(), row.processingState(), row.lastModifiedBy(), row.customMetadata(), row.uploadedBy(), row.uploadedDate(), row.deleted(), row.deletedAt(), row.deletedBy(), row.createdAt(), row.updatedAt(), row.categoryId(), row.categoryName());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<AssetResponse> fromList(List<AssetRow> rows) {
        return rows == null ? List.of() : rows.stream().map(AssetResponse::from).toList();
    }
}
