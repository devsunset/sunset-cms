package com.sunset.cms.author.system.group.dto.request;

import jakarta.validation.constraints.NotEmpty;
import java.util.List;

/**
 * TenantGroupReorderRequest 레코드.
 *
 * 그룹 정렬 순서 일괄 반영 요청이다. {@code orderedIds} 순서대로
 * sort_order가 0부터 다시 매겨지며 자산 저장소 그룹에도 동기화된다.
 */
public record TenantGroupReorderRequest(
        @NotEmpty List<Long> orderedIds) {
}
