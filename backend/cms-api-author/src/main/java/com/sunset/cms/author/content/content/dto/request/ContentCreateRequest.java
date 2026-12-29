package com.sunset.cms.author.content.content.dto.request;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.Map;
/**
 * ContentCreateRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record ContentCreateRequest(
        @NotBlank(message = "제목은 필수입니다.")
        @Size(max = 255, message = "제목은 255자 이내여야 합니다.")
        String title,

        /** 공개 URL 슬러그(소문자·하이픈·영숫자). 미입력 시 DRAFT만 가능, 발행 전 필수. */
        @Size(max = 1024, message = "슬러그는 1024자 이내여야 합니다.")
        String slug,

        Map<String, Object> metadata,

        Long siteNodeId,

        /** 작성 시 선택한 콘텐츠 유형(없으면 null). metadata.contentTypeId 보조 허용. */
        @JsonProperty("contentTypeId")
        @JsonAlias("content_type_id")
        Long contentTypeId,

        /** 발행 만료 시각(선택, 미래 시각). 지나면 공개 조회에서 제외되고 자동 아카이브된다. */
        LocalDateTime expiresAt
) {}
