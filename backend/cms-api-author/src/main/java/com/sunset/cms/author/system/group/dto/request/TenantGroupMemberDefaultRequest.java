package com.sunset.cms.author.system.group.dto.request;

import jakarta.validation.constraints.NotNull;

/**
 * TenantGroupMemberDefaultRequest 레코드.
 *
 * 구성원의 기본 그룹 지정 요청이다. 기본 그룹 해제는 대체 기본 그룹이
 * 정해지지 않은 상태를 만들므로 {@code makeDefault=true}만 허용하고,
 * 기본 그룹을 바꾸려면 다른 그룹에서 지정하거나 이 그룹에서 제거한다
 * (제거 시 남은 소속 중 첫 그룹이 자동 승격된다).
 */
public record TenantGroupMemberDefaultRequest(
        @NotNull Boolean makeDefault) {
}
