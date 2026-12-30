'use client';

import type { CommonCodeGroupResponse, CommonCodeItemResponse } from '@/features/system/code/types';

import { apiFetchJson } from '@sunset/api-common';
import { useQuery } from '@tanstack/react-query';

export function useCommonCodeGroupByKey(groupKey: string, enabled = true) {
  const key = groupKey.trim();
  return useQuery({
    queryKey: ['admin-common-code-group-by-key', key],
    queryFn: async () => {
      const r = await apiFetchJson<CommonCodeGroupResponse>(`/api/admin/system/code/groups/by-key/${encodeURIComponent(key)}`);
      if (!r.success || r.data == null) throw new Error(r.message ?? '공통코드 그룹을 불러오지 못했습니다.');
      return r.data;
    },
    enabled: enabled && key.length > 0,
  });
}

export function useCommonCodeChildrenByGroupKey(params: Readonly<{ groupKey: string; parentId?: number | null; enabled?: boolean }>) {
  const gq = useCommonCodeGroupByKey(params.groupKey, params.enabled ?? true);
  const groupId = gq.data?.id;
  const parentId = params.parentId ?? null;
  const sp = new URLSearchParams();
  if (parentId != null) sp.set('parentId', String(parentId));
  const qs = sp.toString();
  const suffix = qs.length > 0 ? `?${qs}` : '';
  const itemsQuery = useQuery({
    queryKey: ['admin-common-code-children-by-key', params.groupKey.trim(), groupId ?? 0, parentId ?? 0],
    queryFn: async () => {
      if (groupId == null) return [];
      const r = await apiFetchJson<CommonCodeItemResponse[]>(`/api/admin/system/code/groups/${groupId}/items${suffix}`);
      if (!r.success || r.data == null) throw new Error(r.message ?? '공통코드 목록을 불러오지 못했습니다.');
      return r.data;
    },
    enabled: (params.enabled ?? true) && groupId != null,
  });

  return {
    group: gq.data ?? null,
    groupLoading: gq.isLoading,
    groupError: gq.error,
    items: itemsQuery.data ?? [],
    itemsLoading: itemsQuery.isLoading,
    itemsError: itemsQuery.error,
  } as const;
}

