package com.sunset.cms.author.content.content.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.Map;
/**
 * SiteNodeUpsertRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */

public record SiteNodeUpsertRequest(
        Long parentId,
        @NotBlank(message = "노드 이름은 필수입니다.")
        @Size(max = 255, message = "노드 이름은 255자 이내여야 합니다.")
        String name,
        // 홈 루트 노드(path='') 수정은 slug가 없다. 필수 여부는 서비스가 노드별로 검증한다.
        @Size(max = 255, message = "slugSegment는 255자 이내여야 합니다.")
        String slugSegment,
        @Size(max = 20, message = "nodeRole은 20자 이내여야 합니다.")
        String nodeRole,
        @Size(max = 20, message = "bindingType은 20자 이내여야 합니다.")
        String bindingType,
        @Size(max = 255, message = "bindingRef는 255자 이내여야 합니다.")
        String bindingRef,
        Map<String, Object> bindingParams,
        Map<String, Object> nameI18n,
        @Size(max = 20, message = "status는 20자 이내여야 합니다.")
        String status,
        Integer sortOrder
) {}
