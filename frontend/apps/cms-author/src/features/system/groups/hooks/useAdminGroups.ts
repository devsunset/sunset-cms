'use client';

/**
 * 그룹사(테넌트) 목록 — 공통코드 `TENANT_GROUP` 루트의 코드 아이템을 사용한다.
 * 생성·수정·정렬은 `/admin/system/code`에서 관리한다.
 */

import type { GroupRow } from '@/features/system/groups/types';
import type { SearchResult } from '@/shared/types/search-result';

import { apiFetchJson } from '@sunset/api-common';
import { useQuery } from '@tanstack/react-query';

export type CommonCodeSearchField = 'CATEGORY' | 'CODE' | 'NAME' | 'DESCRIPTION';

export type AdminCommonCodeListParams = Readonly<{
  enabledOnly?: boolean;
  page?: number;
  size?: number;
}>;

export function useAdminGroups(listParams: AdminCommonCodeListParams = {}, queryOptions?: Readonly<{ enabled?: boolean }>) {
  const enabledOnly = listParams.enabledOnly ?? false;
  const page = listParams.page ?? 0;
  const size = listParams.size ?? 500;

  return useQuery({
    queryKey: ['author-admin-groups', enabledOnly, page, size],
    queryFn: async () => {
      const g = await apiFetchJson<{ id: number }>(`/api/admin/system/code/groups/by-key/TENANT_GROUP`);
      if (!g.success || g.data == null) throw new Error(g.message ?? '그룹(테넌트) 정보를 불러오지 못했습니다.');

      const sp = new URLSearchParams();
      if (enabledOnly) sp.set('enabled', 'true');
      const qs = sp.toString();
      const suffix = qs.length > 0 ? `?${qs}` : '';
      const r = await apiFetchJson<GroupRow[]>(`/api/admin/system/code/groups/${g.data.id}/items${suffix}`);
      if (!r.success || r.data == null) throw new Error(r.message ?? '그룹 목록을 불러오지 못했습니다.');

      const items = r.data;
      const total = items.length;
      const safePage = Math.max(0, page);
      const safeSize = Math.max(1, size);
      const offset = safePage * safeSize;
      return { total, page: safePage, size: safeSize, items: items.slice(offset, offset + safeSize) } satisfies SearchResult<GroupRow>;
    },
    enabled: queryOptions?.enabled ?? true,
  });
}

export function useCreateAdminGroup() {
  throw new Error('그룹사 전용 생성 API는 없습니다. 공통코드 화면(`/admin/system/code`)에서 TENANT_GROUP 항목을 추가하세요.');
}

export function usePatchAdminGroup() {
  throw new Error('그룹사 전용 수정 API는 없습니다. 공통코드 화면(`/admin/system/code`)에서 TENANT_GROUP 항목을 수정하세요.');
}

export function useReorderAdminGroup() {
  throw new Error('그룹사 전용 정렬 API는 없습니다. 공통코드 화면(`/admin/system/code`)에서 TENANT_GROUP 정렬을 변경하세요.');
}
