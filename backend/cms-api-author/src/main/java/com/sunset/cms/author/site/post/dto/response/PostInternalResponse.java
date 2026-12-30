package com.sunset.cms.author.site.post.dto.response;

import java.time.OffsetDateTime;
/**
 * PostInternalResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record PostInternalResponse(
        Long id,
        Long groupId,
        String groupName,
        String title,
        String bodyHtml,
        String status,
        OffsetDateTime exposeFrom,
        OffsetDateTime exposeTo,
        Long viewCount,
        Boolean active,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {}
