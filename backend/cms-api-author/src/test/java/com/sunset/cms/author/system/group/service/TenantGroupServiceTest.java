package com.sunset.cms.author.system.group.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.system.group.dto.request.TenantGroupInsertInternalRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupCreateRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupMemberAddRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupPatchRequest;
import com.sunset.cms.author.system.group.dto.request.TenantGroupPermissionsRequest;
import com.sunset.cms.author.system.group.dto.response.TenantGroupPermissionCatalogInternalResponse;
import com.sunset.cms.author.system.group.dto.response.TenantGroupResponse;
import com.sunset.cms.author.system.group.dto.response.TenantGroupInternalResponse;
import com.sunset.cms.author.system.group.dto.response.UserGroupMembershipInternalResponse;
import com.sunset.cms.author.system.group.mapper.TenantGroupMapper;
import com.sunset.cms.author.system.rbac.service.RbacPermissionService;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.infra.security.UserPrincipal;
import java.time.OffsetDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/** 그룹 등록 시 자산 저장소 그룹 동기화, 코드 변경 거부, 사용 중 삭제 거부 테스트. */
class TenantGroupServiceTest {

    private final TenantGroupMapper mapper = mock(TenantGroupMapper.class);
    private final RbacPermissionService rbac = mock(RbacPermissionService.class);
    private final TenantGroupService service = new TenantGroupService(mapper, rbac, new TenantGroupMemberService(mapper, rbac));

    private static final UserPrincipal SUPER =
            new UserPrincipal("admin", "관리자", "ROLE_SUPER_ADMIN", "SUPER_ADMIN", false);
    private static final UserPrincipal EDITOR =
            new UserPrincipal("editor", "편집자", "ROLE_EDITOR", "EDITOR", false);

    private static TenantGroupInternalResponse row(long memberCount, long assetCount) {
        return new TenantGroupInternalResponse(
                7L, "SALES", "영업", "영업 그룹", true, 3,
                memberCount, 0L, assetCount, 0L, 0L,
                OffsetDateTime.now(), OffsetDateTime.now());
    }

    @Test
    void createInsertsTenantAndAssetMirrorItems() {
        when(mapper.selectItemIdByGroupKeyAndCode("TENANT_GROUP", "SALES")).thenReturn(null, 7L);
        when(mapper.selectItemIdByGroupKeyAndCode("ASSET_TENANT_GROUP", "SALES")).thenReturn(null);
        when(mapper.selectCodeGroupIdByKey("TENANT_GROUP")).thenReturn(1L);
        when(mapper.selectCodeGroupIdByKey("ASSET_TENANT_GROUP")).thenReturn(2L);
        when(mapper.selectNextSortOrder("TENANT_GROUP")).thenReturn(5);
        when(mapper.selectGroupById(7L)).thenReturn(row(0, 0));

        TenantGroupResponse created = service.create(
                new TenantGroupCreateRequest(" sales ", "영업", "영업 그룹", null, null));

        assertThat(created.code()).isEqualTo("SALES");
        ArgumentCaptor<TenantGroupInsertInternalRequest> captor = ArgumentCaptor.forClass(TenantGroupInsertInternalRequest.class);
        verify(mapper, times(2)).insertItem(captor.capture());
        assertThat(captor.getAllValues()).extracting(TenantGroupInsertInternalRequest::codeGroupId)
                .containsExactly(1L, 2L);
        assertThat(captor.getAllValues()).allSatisfy(p -> {
            assertThat(p.code()).isEqualTo("SALES");
            assertThat(p.enabled()).isTrue();
            assertThat(p.sortOrder()).isEqualTo(5);
        });
    }

    @Test
    void createRejectsDuplicateCodeAndInvalidCode() {
        when(mapper.selectItemIdByGroupKeyAndCode("TENANT_GROUP", "SALES")).thenReturn(7L);
        assertThatThrownBy(() -> service.create(
                new TenantGroupCreateRequest("SALES", "영업", null, true, null)))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("이미 존재하는 그룹 코드");
        assertThatThrownBy(() -> service.create(
                new TenantGroupCreateRequest("sales-1", "영업", null, true, null)))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("대문자 영문과 언더스코어");
        verify(mapper, never()).insertItem(any());
    }

    @Test
    void patchRejectsCodeChange() {
        when(mapper.selectGroupById(7L)).thenReturn(row(0, 0));
        assertThatThrownBy(() -> service.patch(7L,
                new TenantGroupPatchRequest("MARKETING", "마케팅", null, null, null), SUPER))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("변경할 수 없습니다");
        verify(mapper, never()).updateItemPatch(any());
    }

    @Test
    void deleteRejectsGroupInUseWithCounts() {
        when(mapper.selectGroupById(7L)).thenReturn(row(3, 12));
        when(mapper.countMirrorChildren("SALES")).thenReturn(0L);
        when(mapper.countPendingAccountRequests(7L)).thenReturn(1L);

        assertThatThrownBy(() -> service.delete(7L))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("소속 사용자 3명")
                .hasMessageContaining("자산 12건")
                .hasMessageContaining("승인 대기 계정 신청 1건");
        verify(mapper, never()).deleteItem(anyLong());
    }

    @Test
    void deleteRemovesMirrorAndTenantItemsWhenUnused() {
        when(mapper.selectGroupById(7L)).thenReturn(row(0, 0));
        when(mapper.countMirrorChildren("SALES")).thenReturn(0L);
        when(mapper.countPendingAccountRequests(7L)).thenReturn(0L);
        when(mapper.selectItemIdByGroupKeyAndCode("ASSET_TENANT_GROUP", "SALES")).thenReturn(9L);
        when(mapper.deleteItem(7L)).thenReturn(1);

        service.delete(7L);

        verify(mapper).deleteItem(9L);
        verify(mapper).deleteItem(7L);
    }

    @Test
    void searchEscapesLikeWildcardsAndWhitelistsSort() {
        when(mapper.countGroups(eq(true), eq("a\\%b\\_c"))).thenReturn(0L);
        when(mapper.selectGroupsPaged(eq(true), eq("a\\%b\\_c"), eq("sortOrder"), eq("asc"), eq(0), eq(20)))
                .thenReturn(List.of());

        var result = service.search(true, "a%b_c", "code; DROP TABLE", "sideways", 0, 20);

        assertThat(result.total()).isZero();
        verify(mapper).selectGroupsPaged(true, "a\\%b\\_c", "sortOrder", "asc", 0, 20);
    }

    @Test
    void addMembersMakesFirstGroupDefaultAndSkipsExistingMembers() {
        when(mapper.selectGroupById(7L)).thenReturn(row(1, 0));
        when(mapper.countGroupPermissions(7L)).thenReturn(0L);
        when(mapper.selectExistingUserIds(List.of("newbie", "oldie")))
                .thenReturn(List.of("newbie", "oldie"));
        // newbie: 소속 없음 → 이 그룹이 기본 그룹. oldie: 이미 소속 → 건너뜀.
        when(mapper.selectUserMemberships("newbie"))
                .thenReturn(List.of()).thenReturn(List.of(new UserGroupMembershipInternalResponse(7L, false, 3)));
        when(mapper.selectUserLegacyGroupId("newbie")).thenReturn(null);
        when(mapper.selectUserMemberships("oldie"))
                .thenReturn(List.of(new UserGroupMembershipInternalResponse(7L, true, 3)));
        when(mapper.selectUserLegacyGroupId("oldie")).thenReturn(7L);

        var result = service.addMembers(
                7L, new TenantGroupMemberAddRequest(List.of("newbie", "oldie"), false), EDITOR);

        assertThat(result.addedCount()).isEqualTo(1);
        assertThat(result.alreadyMemberCount()).isEqualTo(1);
        verify(mapper).insertMembership("newbie", 7L, false);
        verify(mapper).setMembershipDefault("newbie", 7L);
        verify(mapper).updateUserLegacyGroupId("newbie", 7L);
        verify(rbac).evictGroupPermissionCache();
    }

    @Test
    void addMembersRejectsDisabledGroupMissingUserAndDuplicates() {
        TenantGroupInternalResponse disabled = new TenantGroupInternalResponse(
                7L, "SALES", "영업", null, false, 3, 0L, 0L, 0L, 0L, 0L,
                OffsetDateTime.now(), OffsetDateTime.now());
        when(mapper.selectGroupById(7L)).thenReturn(disabled);
        when(mapper.countGroupPermissions(7L)).thenReturn(0L);
        assertThatThrownBy(() -> service.addMembers(
                7L, new TenantGroupMemberAddRequest(List.of("u1"), false), EDITOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("미사용 그룹에는 구성원을 추가할 수 없습니다");

        when(mapper.selectGroupById(7L)).thenReturn(row(0, 0));
        when(mapper.selectExistingUserIds(List.of("ghost"))).thenReturn(List.of());
        assertThatThrownBy(() -> service.addMembers(
                7L, new TenantGroupMemberAddRequest(List.of("ghost"), false), EDITOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("존재하지 않는 사용자");
        assertThatThrownBy(() -> service.addMembers(
                7L, new TenantGroupMemberAddRequest(List.of("u1", "u1"), false), EDITOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("중복된 사용자 ID");
        verify(mapper, never()).insertMembership(any(), anyLong(), eq(false));
    }

    @Test
    void privilegedGroupMemberChangeRequiresPermissionAdmin() {
        when(mapper.selectGroupById(7L)).thenReturn(row(0, 0));
        when(mapper.countGroupPermissions(7L)).thenReturn(2L);
        // 그룹 권한이 있는 그룹: RBAC_ADMIN UPDATE 없는 편집자는 구성원을 바꿀 수 없다.
        assertThatThrownBy(() -> service.addMembers(
                7L, new TenantGroupMemberAddRequest(List.of("editor"), false), EDITOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("권한 관리자");
        verify(mapper, never()).insertMembership(any(), anyLong(), eq(false));
    }

    @Test
    void removeMemberPromotesNextGroupAsDefault() {
        when(mapper.selectGroupById(7L)).thenReturn(row(1, 0));
        when(mapper.countGroupPermissions(7L)).thenReturn(0L);
        when(mapper.selectExistingUserIds(List.of("u1"))).thenReturn(List.of("u1"));
        // 제거 전: 7(기본)+9 소속. 제거 후 재산정에서는 9만 남는다.
        when(mapper.selectUserMemberships("u1"))
                .thenReturn(List.of(new UserGroupMembershipInternalResponse(7L, true, 3),
                        new UserGroupMembershipInternalResponse(9L, false, 4)))
                .thenReturn(List.of(new UserGroupMembershipInternalResponse(9L, false, 4)));
        when(mapper.selectUserLegacyGroupId("u1")).thenReturn(7L, (Long) null);

        var result = service.removeMember(7L, "u1", EDITOR);

        assertThat(result.removedCount()).isEqualTo(1);
        verify(mapper).deleteMembership("u1", 7L);
        verify(mapper).setMembershipDefault("u1", 9L);
        verify(mapper).updateUserLegacyGroupId("u1", 9L);
    }

    @Test
    void removeMemberRejectsNonMember() {
        when(mapper.selectGroupById(7L)).thenReturn(row(0, 0));
        when(mapper.countGroupPermissions(7L)).thenReturn(0L);
        when(mapper.selectExistingUserIds(List.of("u1"))).thenReturn(List.of("u1"));
        when(mapper.selectUserMemberships("u1")).thenReturn(List.of());
        when(mapper.selectUserLegacyGroupId("u1")).thenReturn(null);

        assertThatThrownBy(() -> service.removeMember(7L, "u1", EDITOR))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("소속 사용자가 아닙니다");
        verify(mapper, never()).deleteMembership(any(), anyLong());
    }

    @Test
    void replacePermissionsValidatesCatalogAndAutoAddsRead() {
        when(mapper.selectGroupById(7L)).thenReturn(row(0, 0));
        when(mapper.selectPermissionCatalog()).thenReturn(List.of(
                new TenantGroupPermissionCatalogInternalResponse("CONTENT", "콘텐츠", "콘텐츠 관리", true),
                new TenantGroupPermissionCatalogInternalResponse("DASHBOARD", "대시보드", "대시보드", false)));
        when(mapper.selectGroupPermissions(7L)).thenReturn(List.of());

        service.replacePermissions(7L, new TenantGroupPermissionsRequest(List.of(
                new TenantGroupPermissionsRequest.PermissionItem("content", "update"))));

        // UPDATE만 보내도 READ가 함께 부여된다.
        verify(mapper).deleteGroupPermissions(7L);
        verify(mapper).insertGroupPermission(7L, "CONTENT", "READ");
        verify(mapper).insertGroupPermission(7L, "CONTENT", "UPDATE");
        verify(rbac).evictGroupPermissionCache();

        assertThatThrownBy(() -> service.replacePermissions(7L,
                new TenantGroupPermissionsRequest(List.of(
                        new TenantGroupPermissionsRequest.PermissionItem("NOPE", "READ")))))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("부여할 수 없는 리소스");
        assertThatThrownBy(() -> service.replacePermissions(7L,
                new TenantGroupPermissionsRequest(List.of(
                        new TenantGroupPermissionsRequest.PermissionItem("DASHBOARD", "EXPORT_EXCEL")))))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("엑셀 다운로드를 지원하지 않아");
        assertThatThrownBy(() -> service.replacePermissions(7L,
                new TenantGroupPermissionsRequest(List.of(
                        new TenantGroupPermissionsRequest.PermissionItem("CONTENT", "READ"),
                        new TenantGroupPermissionsRequest.PermissionItem("CONTENT", "READ")))))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("중복된 권한 항목");
    }
}
