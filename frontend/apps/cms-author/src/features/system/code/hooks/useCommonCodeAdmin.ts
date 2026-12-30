'use client';

import type {
  CommonCodeGroupResponse,
  CommonCodeItemResponse,
} from '@/features/system/code/types';
import type { SearchResultResponse } from '@/shared/types/search-result-response';

import { apiFetchJson } from '@sunset/api-common';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export type GroupListRequest = Readonly<{
  enabled?: boolean;
  searchText?: string;
  page?: number;
  size?: number;
}>;

function buildGroupListQs(params: GroupListRequest): string {
  const sp = new URLSearchParams();
  if (params.enabled !== undefined)
    sp.set('enabled', params.enabled ? 'true' : 'false');
  const st = params.searchText?.trim() ?? '';
  if (st.length > 0) sp.set('searchText', st);
  sp.set('page', String(params.page ?? 0));
  sp.set('size', String(params.size ?? 20));
  const qs = sp.toString();
  return qs.length > 0 ? `?${qs}` : '';
}

export function useCommonCodeGroups(
  params: GroupListRequest,
  queryOptions?: Readonly<{ enabled?: boolean }>,
) {
  const qs = buildGroupListQs(params);
  return useQuery({
    queryKey: ['admin-common-code-groups', qs],
    queryFn: async () => {
      const r = await apiFetchJson<SearchResultResponse<CommonCodeGroupResponse>>(
        `/api/admin/system/code/groups${qs}`,
      );
      if (!r.success || r.data == null)
        throw new Error(r.message ?? '그룹 목록을 불러오지 못했습니다.');
      return r.data;
    },
    enabled: queryOptions?.enabled ?? true,
  });
}

export function useReorderCommonCodeGroups() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (orderedIds: number[]) => {
      const json = await apiFetchJson<null>(
        '/api/admin/system/code/groups/reorder',
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderedIds }),
        },
      );
      if (!json.success)
        throw new Error(json.message ?? '요청에 실패했습니다.');
    },
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: ['admin-common-code-groups'] }),
  });
}

export function useCreateCommonCodeGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const json = await apiFetchJson<CommonCodeGroupResponse>(
        '/api/admin/system/code/groups',
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      );
      if (!json.success || json.data == null)
        throw new Error(json.message ?? '요청에 실패했습니다.');
      return json.data;
    },
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: ['admin-common-code-groups'] }),
  });
}

export function usePatchCommonCodeGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      body,
    }: {
      id: number;
      body: Record<string, unknown>;
    }) => {
      const json = await apiFetchJson<CommonCodeGroupResponse>(
        `/api/admin/system/code/groups/${id}`,
        {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      );
      if (!json.success || json.data == null)
        throw new Error(json.message ?? '요청에 실패했습니다.');
      return json.data;
    },
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: ['admin-common-code-groups'] }),
  });
}

export type ItemListRequest = Readonly<{
  groupId: number;
  parentId?: number | null;
  enabled?: boolean;
}>;

function buildItemListQs(params: ItemListRequest): string {
  const sp = new URLSearchParams();
  if (params.parentId !== undefined && params.parentId !== null)
    sp.set('parentId', String(params.parentId));
  if (params.enabled !== undefined)
    sp.set('enabled', params.enabled ? 'true' : 'false');
  const qs = sp.toString();
  return qs.length > 0 ? `?${qs}` : '';
}

export function useCommonCodeItems(
  params: ItemListRequest,
  queryOptions?: Readonly<{ enabled?: boolean }>,
) {
  const qs = buildItemListQs(params);
  return useQuery({
    queryKey: ['admin-common-code-items', params.groupId, qs],
    queryFn: async () => {
      const r = await apiFetchJson<CommonCodeItemResponse[]>(
        `/api/admin/system/code/groups/${params.groupId}/items${qs}`,
      );
      if (!r.success || r.data == null)
        throw new Error(r.message ?? '코드 목록을 불러오지 못했습니다.');
      return r.data;
    },
    enabled: queryOptions?.enabled ?? true,
  });
}

export function useReorderCommonCodeItems() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      groupId,
      parentId,
      orderedIds,
    }: {
      groupId: number;
      parentId: number | null;
      orderedIds: number[];
    }) => {
      const sp = new URLSearchParams();
      if (parentId != null) sp.set('parentId', String(parentId));
      const qs = sp.toString();
      const suffix = qs.length > 0 ? `?${qs}` : '';
      const json = await apiFetchJson<null>(
        `/api/admin/system/code/groups/${groupId}/items/reorder${suffix}`,
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderedIds }),
        },
      );
      if (!json.success)
        throw new Error(json.message ?? '요청에 실패했습니다.');
    },
    onSuccess: (_d, vars) =>
      void qc.invalidateQueries({
        queryKey: ['admin-common-code-items', vars.groupId],
      }),
  });
}

export function useCreateCommonCodeItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const json = await apiFetchJson<CommonCodeItemResponse>(
        '/api/admin/system/code/items',
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      );
      if (!json.success || json.data == null)
        throw new Error(json.message ?? '요청에 실패했습니다.');
      return json.data;
    },
    onSuccess: (_d, vars) => {
      const groupId = Number(vars.groupId);
      void qc.invalidateQueries({
        queryKey: ['admin-common-code-items', groupId],
      });
    },
  });
}

export function usePatchCommonCodeItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      body,
    }: {
      id: number;
      body: Record<string, unknown>;
    }) => {
      const json = await apiFetchJson<CommonCodeItemResponse>(
        `/api/admin/system/code/items/${id}`,
        {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      );
      if (!json.success || json.data == null)
        throw new Error(json.message ?? '요청에 실패했습니다.');
      return json.data;
    },
    onSuccess: (data) => {
      void qc.invalidateQueries({
        queryKey: ['admin-common-code-items', data.groupId],
      });
    },
  });
}

export function useDeleteCommonCodeGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const json = await apiFetchJson<null>(
        `/api/admin/system/code/groups/${id}`,
        {
          method: 'DELETE',
          credentials: 'same-origin',
        },
      );
      if (!json.success)
        throw new Error(json.message ?? '요청에 실패했습니다.');
    },
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: ['admin-common-code-groups'] }),
  });
}

export function useDeleteCommonCodeItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: number; groupId: number | null }) => {
      const json = await apiFetchJson<null>(
        `/api/admin/system/code/items/${id}`,
        {
          method: 'DELETE',
          credentials: 'same-origin',
        },
      );
      if (!json.success)
        throw new Error(json.message ?? '요청에 실패했습니다.');
    },
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({
        queryKey: ['admin-common-code-items', vars.groupId],
      });
    },
  });
}
