package com.sunset.cms.author.content.content.dto.response;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.List;
import com.sunset.cms.author.content.content.dto.row.SiteNodeRow;

/**
 * SiteNodeResponse 레코드.
 *
 * 매퍼 조회 행(SiteNodeRow)을 API 응답으로 변환한 형태이다.
 * JSON 필드명은 기존 행과 동일하게 유지한다.
 */
public record SiteNodeResponse(
        Long id,
        Long parentId,
        String name,
        String slugSegment,
        String path,
        String nodeRole,
        String bindingType,
        String bindingRef,
        Map<String, Object> bindingParams,
        Map<String, Object> nameI18n,
        String status,
        Integer sortOrder,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {

    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static SiteNodeResponse from(SiteNodeRow row) {
        return row == null ? null : new SiteNodeResponse(row.id(), row.parentId(), row.name(), row.slugSegment(), row.path(), row.nodeRole(), row.bindingType(), row.bindingRef(), row.bindingParams(), row.nameI18n(), row.status(), row.sortOrder(), row.createdAt(), row.updatedAt());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<SiteNodeResponse> fromList(List<SiteNodeRow> rows) {
        return rows == null ? List.of() : rows.stream().map(SiteNodeResponse::from).toList();
    }
}
