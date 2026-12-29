package com.sunset.cms.common.dto.response;

import com.sunset.cms.common.dto.row.ContentRow;

import java.util.List;

import java.time.LocalDateTime;
import java.util.Map;

/**
 * ContentResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record ContentResponse(
        Long id,
        String title,
        String slug,
        Map<String, Object> metadata,
        String status,
        String serviceStatus,
        String workflowStatus,
        String authorId,
        Long siteNodeId,
        /** 작성 시 선택한 콘텐츠 유형 ID(없으면 null). 유형 템플릿 변경과 본문은 무관. */
        Long contentTypeId,
        Integer version,
        LocalDateTime publishedAt,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        /** 연결된 사이트 노드 공개 경로(선행 슬래시 없음·루트는 빈 문자열). Publish 목록에서 전체 URL 조합용. */
        String siteNodePath,
        /** 사이트 노드 표시명 전체 경로(예: MENU1 > TEST). Author 목록 그리드 표시용. */
        String siteNodeNamePath,
        /** 서비스 상태 변경 행위자 표시명(없으면 null). 목록 그리드 표시용. */
        String serviceStatusActorUsername,
        /** 워크플로우 상태 변경 행위자 표시명(없으면 null). 목록 그리드 표시용. */
        String workflowStatusActorUsername,
        /** 발행 만료 시각(없으면 null). 지나면 공개 조회 제외·자동 아카이브 대상. */
        LocalDateTime expiresAt,
        /** 휴지통 이동 시각(휴지통 목록에서만 non-null). */
        LocalDateTime deletedAt,
        /** 휴지통으로 보낸 사용자 ID(휴지통 목록에서만 non-null). */
        String deletedBy
) {
    /** 조회 행을 응답으로 변환한다. 행이 없으면 null을 반환한다. */
    public static ContentResponse from(ContentRow row) {
        return row == null ? null : new ContentResponse(row.id(), row.title(), row.slug(), row.metadata(), row.status(), row.serviceStatus(), row.workflowStatus(), row.authorId(), row.siteNodeId(), row.contentTypeId(), row.version(), row.publishedAt(), row.createdAt(), row.updatedAt(), row.siteNodePath(), row.siteNodeNamePath(), row.serviceStatusActorUsername(), row.workflowStatusActorUsername(), row.expiresAt(), row.deletedAt(), row.deletedBy());
    }

    /** 조회 행 목록을 응답 목록으로 변환한다. 목록이 없으면 빈 목록을 반환한다. */
    public static List<ContentResponse> fromList(List<ContentRow> rows) {
        return rows == null ? List.of() : rows.stream().map(ContentResponse::from).toList();
    }
}
