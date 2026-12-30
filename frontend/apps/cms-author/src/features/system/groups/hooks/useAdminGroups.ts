'use client';

/**
 * 그룹(테넌트) 관리 API 훅 — 전용 백엔드 `/api/admin/system/groups`를 사용한다.
 * 서버가 공통 코드 TENANT_GROUP 항목과 자산 저장소 그룹 ASSET_TENANT_GROUP
 * 동일 코드 항목을 한 쌍으로 동기화하므로 화면은 이 훅만으로 완결된다.
 */

import type {
  GroupCandidateResponse,
  GroupCreateRequest,
  GroupMemberChangeResponse,
  GroupMemberResponse,
  GroupPatchRequest,
  GroupPermissionItem,
  GroupPermissionsResponse,
  GroupResponse,
} from '@/features/system/groups/types';
import { RBAC_SESSION_QUERY_KEY } from '@/features/system/rbac/hooks/useRbacSession';
import type { SearchResultResponse } from '@/shared/types/search-result-response';

import { apiFetchJson } from '@sunset/api-common';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export type AdminGroupListRequest = Readonly<{
  /** true면 사용 중인 그룹만, false면 미사용 그룹만, undefined면 전체 */
  enabled?: boolean;
  searchText?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  page?: number;
  size?: number;
}>;

const GROUPS_QUERY_KEY = 'author-admin-groups';

function buildListQs(params: AdminGroupListRequest): string {
  const sp = new URLSearchParams();
  if (params.enabled !== undefined)
    sp.set('enabled', params.enabled ? 'true' : 'false');
  const st = params.searchText?.trim() ?? '';
  if (st.length > 0) sp.set('searchText', st);
  if (params.sortBy) sp.set('sortBy', params.sortBy);
  if (params.sortDir) sp.set('sortDir', params.sortDir);
  sp.set('page', String(params.page ?? 0));
  sp.set('size', String(params.size ?? 20));
  return `?${sp.toString()}`;
}

export function useAdminGroups(
  listParams: AdminGroupListRequest = {},
  queryOptions?: Readonly<{ enabled?: boolean }>,
) {
  const qs = buildListQs(listParams);
  return useQuery({
    queryKey: [GROUPS_QUERY_KEY, qs],
    queryFn: async () => {
      const r = await apiFetchJson<SearchResultResponse<GroupResponse>>(
        `/api/admin/system/groups${qs}`,
      );
      if (!r.success || r.data == null)
        throw new Error(r.message ?? '그룹 목록을 불러오지 못했습니다.');
      return r.data;
    },
    enabled: queryOptions?.enabled ?? true,
  });
}

export function useAdminGroupMembers(
  groupId: number | null,
  params: Readonly<{ searchText?: string; page?: number; size?: number }> = {},
) {
  const sp = new URLSearchParams();
  const st = params.searchText?.trim() ?? '';
  if (st.length > 0) sp.set('searchText', st);
  sp.set('page', String(params.page ?? 0));
  sp.set('size', String(params.size ?? 20));
  const qs = `?${sp.toString()}`;
  return useQuery({
    queryKey: [GROUPS_QUERY_KEY, 'members', groupId, qs],
    queryFn: async () => {
      const r = await apiFetchJson<SearchResultResponse<GroupMemberResponse>>(
        `/api/admin/system/groups/${groupId}/members${qs}`,
      );
      if (!r.success || r.data == null) {
        throw new Error(r.message ?? '소속 사용자 목록을 불러오지 못했습니다.');
      }
      return r.data;
    },
    enabled: groupId != null,
  });
}

function useInvalidateGroups() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: [GROUPS_QUERY_KEY] });
}

export function useCreateAdminGroup() {
  const invalidate = useInvalidateGroups();
  return useMutation({
    mutationFn: async (body: GroupCreateRequest) => {
      const json = await apiFetchJson<GroupResponse>('/api/admin/system/groups', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!json.success || json.data == null)
        throw new Error(json.message ?? '그룹 등록에 실패했습니다.');
      return json.data;
    },
    onSuccess: invalidate,
  });
}

export function usePatchAdminGroup() {
  const invalidate = useInvalidateGroups();
  return useMutation({
    mutationFn: async ({
      id,
      body,
    }: {
      id: number;
      body: GroupPatchRequest;
    }) => {
      const json = await apiFetchJson<GroupResponse>(
        `/api/admin/system/groups/${id}`,
        {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      );
      if (!json.success || json.data == null)
        throw new Error(json.message ?? '그룹 수정에 실패했습니다.');
      return json.data;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteAdminGroup() {
  const invalidate = useInvalidateGroups();
  return useMutation({
    mutationFn: async (id: number) => {
      const json = await apiFetchJson<null>(`/api/admin/system/groups/${id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (!json.success)
        throw new Error(json.message ?? '그룹 삭제에 실패했습니다.');
    },
    onSuccess: invalidate,
  });
}

export function useReorderAdminGroup() {
  const invalidate = useInvalidateGroups();
  return useMutation({
    mutationFn: async (orderedIds: number[]) => {
      const json = await apiFetchJson<null>(
        '/api/admin/system/groups/reorder',
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderedIds }),
        },
      );
      if (!json.success)
        throw new Error(json.message ?? '그룹 정렬 변경에 실패했습니다.');
    },
    onSuccess: invalidate,
  });
}

/**
 * 구성원·권한 변경은 본인 권한·메뉴에도 영향을 줄 수 있어
 * 그룹 목록과 RBAC 세션을 함께 무효화한다.
 */
function useInvalidateGroupsAndSession() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: [GROUPS_QUERY_KEY] });
    void qc.invalidateQueries({ queryKey: RBAC_SESSION_QUERY_KEY });
  };
}

export function useAdminGroupCandidates(
  groupId: number | null,
  params: Readonly<{ searchText?: string; page?: number; size?: number }> = {},
  queryOptions?: Readonly<{ enabled?: boolean }>,
) {
  const sp = new URLSearchParams();
  const st = params.searchText?.trim() ?? '';
  if (st.length > 0) sp.set('searchText', st);
  sp.set('page', String(params.page ?? 0));
  sp.set('size', String(params.size ?? 10));
  const qs = `?${sp.toString()}`;
  return useQuery({
    queryKey: [GROUPS_QUERY_KEY, 'candidates', groupId, qs],
    queryFn: async () => {
      const r = await apiFetchJson<SearchResultResponse<GroupCandidateResponse>>(
        `/api/admin/system/groups/${groupId}/member-candidates${qs}`,
      );
      if (!r.success || r.data == null) {
        throw new Error(r.message ?? '추가 후보 목록을 불러오지 못했습니다.');
      }
      return r.data;
    },
    enabled: groupId != null && (queryOptions?.enabled ?? true),
  });
}

export function useAddAdminGroupMembers() {
  const invalidate = useInvalidateGroupsAndSession();
  return useMutation({
    mutationFn: async ({
      id,
      userIds,
      makeDefault,
    }: {
      id: number;
      userIds: string[];
      makeDefault: boolean;
    }) => {
      const json = await apiFetchJson<GroupMemberChangeResponse>(
        `/api/admin/system/groups/${id}/members`,
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userIds, makeDefault }),
        },
      );
      if (!json.success || json.data == null)
        throw new Error(json.message ?? '구성원 추가에 실패했습니다.');
      return json.data;
    },
    onSuccess: invalidate,
  });
}

export function useRemoveAdminGroupMember() {
  const invalidate = useInvalidateGroupsAndSession();
  return useMutation({
    mutationFn: async ({ id, userId }: { id: number; userId: string }) => {
      const json = await apiFetchJson<GroupMemberChangeResponse>(
        `/api/admin/system/groups/${id}/members/${encodeURIComponent(userId)}`,
        { method: 'DELETE', credentials: 'same-origin' },
      );
      if (!json.success || json.data == null)
        throw new Error(json.message ?? '구성원 제거에 실패했습니다.');
      return json.data;
    },
    onSuccess: invalidate,
  });
}

export function useSetAdminGroupMemberDefault() {
  const invalidate = useInvalidateGroupsAndSession();
  return useMutation({
    mutationFn: async ({ id, userId }: { id: number; userId: string }) => {
      const json = await apiFetchJson<GroupMemberChangeResponse>(
        `/api/admin/system/groups/${id}/members/${encodeURIComponent(userId)}`,
        {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ makeDefault: true }),
        },
      );
      if (!json.success || json.data == null)
        throw new Error(json.message ?? '기본 그룹 지정에 실패했습니다.');
      return json.data;
    },
    onSuccess: invalidate,
  });
}

export function useAdminGroupPermissions(groupId: number | null) {
  return useQuery({
    queryKey: [GROUPS_QUERY_KEY, 'permissions', groupId],
    queryFn: async () => {
      const r = await apiFetchJson<GroupPermissionsResponse>(
        `/api/admin/system/groups/${groupId}/permissions`,
      );
      if (!r.success || r.data == null) {
        throw new Error(r.message ?? '그룹 권한을 불러오지 못했습니다.');
      }
      return r.data;
    },
    enabled: groupId != null,
  });
}

export function useReplaceAdminGroupPermissions() {
  const invalidate = useInvalidateGroupsAndSession();
  return useMutation({
    mutationFn: async ({
      id,
      permissions,
    }: {
      id: number;
      permissions: GroupPermissionItem[];
    }) => {
      const json = await apiFetchJson<GroupPermissionsResponse>(
        `/api/admin/system/groups/${id}/permissions`,
        {
          method: 'PUT',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ permissions }),
        },
      );
      if (!json.success || json.data == null)
        throw new Error(json.message ?? '그룹 권한 저장에 실패했습니다.');
      return json.data;
    },
    onSuccess: invalidate,
  });
}
