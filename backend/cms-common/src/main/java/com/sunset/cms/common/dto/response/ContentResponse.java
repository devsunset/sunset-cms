package com.sunset.cms.common.dto.response;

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
        String workflowStatusActorUsername
) {}
