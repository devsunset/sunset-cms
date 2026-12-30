package com.sunset.cms.author.site.geo.service.support;

import com.sunset.cms.author.site.geo.dto.response.GeoContentInternalResponse;
import java.time.OffsetDateTime;
import java.util.Map;

/**
 * GEO 평가 대상 콘텐츠 스냅샷.
 *
 * <p>활성 리비전(작업본)이 있으면 리비전을, 없으면 마스터(LIVE)를 평가한다.
 * 배포 검사는 "배포될 내용"을 봐야 하므로 작업본 우선이 맞고, 점수·JSON-LD
 * 미리보기도 작성자가 지금 편집 중인 내용을 보여주는 편이 유용하다.
 * 어느 쪽을 평가했는지는 {@code source}(REVISION/MASTER)로 응답에 남긴다.</p>
 */
public record GeoContentSnapshot(
        long contentId,
        String title,
        String slug,
        String serviceStatus,
        OffsetDateTime publishedAt,
        OffsetDateTime updatedAt,
        String authorName,
        String contentTypeCode,
        String contentTypeName,
        Map<String, Object> metadata,
        String source,
        Long revisionId,
        String workflowStatus,
        GeoContentInternalResponse row) {

    public static GeoContentSnapshot from(GeoContentInternalResponse row) {
        boolean useRevision = row.revisionId() != null;
        return new GeoContentSnapshot(
                row.contentId(),
                useRevision && row.revisionTitle() != null ? row.revisionTitle() : row.title(),
                useRevision && row.revisionSlug() != null ? row.revisionSlug() : row.slug(),
                row.serviceStatus(),
                row.publishedAt(),
                useRevision && row.revisionUpdatedAt() != null
                        ? row.revisionUpdatedAt() : row.masterUpdatedAt(),
                row.authorName(),
                row.contentTypeCode(),
                row.contentTypeName(),
                useRevision && row.revisionMetadata() != null
                        ? row.revisionMetadata() : row.masterMetadata(),
                useRevision ? "REVISION" : "MASTER",
                row.revisionId(),
                row.workflowStatus(),
                row);
    }

    public GeoMetadataReader.View view() {
        return GeoMetadataReader.read(metadata);
    }
}
