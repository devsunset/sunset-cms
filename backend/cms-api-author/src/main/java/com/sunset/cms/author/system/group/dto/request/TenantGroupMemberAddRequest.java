package com.sunset.cms.author.system.group.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * TenantGroupMemberAddRequest 레코드.
 *
 * 그룹 구성원 일괄 추가 요청이다. {@code makeDefault}가 true면 추가되는
 * 사용자의 기본 그룹을 이 그룹으로 바꾸고(기존 기본 그룹 해제),
 * false면 기본 그룹이 없는 사용자에게만 이 그룹이 기본 그룹이 된다.
 */
public record TenantGroupMemberAddRequest(
        @NotEmpty @Size(max = 100) List<@NotBlank @Size(max = 50) String> userIds,
        Boolean makeDefault) {
}
