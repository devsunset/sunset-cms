package com.sunset.cms.author.site.banner.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import com.sunset.cms.author.site.banner.dto.row.BannerRow;

/**
 * BannerResponse 레코드.
 *
 * 매퍼 조회 행(BannerRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record BannerResponse(
        Long id,
        String title,
        String placementCode,
        String imageUrl,
        String bodyHtml,
        String linkUrl,
        String targetWindow,
        Integer sortOrder,
        OffsetDateTime exposeFrom,
        OffsetDateTime exposeTo,
        Boolean active,
        OffsetDateTime updatedAt,
        String locale,
        Map<String, Object> targeting,
        String abGroup,
        String abVariant,
        Integer abWeight) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static BannerResponse from(BannerRow row) {
        return row == null ? null : new BannerResponse(row.id(), row.title(), row.placementCode(), row.imageUrl(), row.bodyHtml(), row.linkUrl(), row.targetWindow(), row.sortOrder(), row.exposeFrom(), row.exposeTo(), row.active(), row.updatedAt(), row.locale(), row.targeting(), row.abGroup(), row.abVariant(), row.abWeight());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<BannerResponse> fromList(List<BannerRow> rows) {
        return rows == null ? List.of() : rows.stream().map(BannerResponse::from).toList();
    }
}
