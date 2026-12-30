'use client';

import type { AdminUserResponse, UserAdminFilterState } from '@/features/system/user/types';
import { toIsoQueryParam } from '@/shared/lib/date-time';
import type { SearchResultResponse } from '@/shared/types/search-result-response';

import { apiFetchJson } from '@sunset/api-common';
import { useQuery } from '@tanstack/react-query';

type ServerSortDirection = 'asc' | 'desc';
type UserServerSort = Readonly<{
  sortBy: string;
  sortDir: ServerSortDirection;
}>;

function appendFilterParam(
  sp: URLSearchParams,
  key: string,
  raw: string,
  isDateTime: boolean,
): void {
  const t = raw.trim();
  if (t.length === 0) {
    return;
  }
  const v = isDateTime ? toIsoQueryParam(raw) : t;
  if (v.length === 0) {
    return;
  }
  sp.set(key, v);
}

function buildUserQueryString(
  page: number,
  size: number,
  f: UserAdminFilterState,
  sort: UserServerSort | null,
): string {
  const sp = new URLSearchParams();
  sp.set('page', String(page));
  sp.set('size', String(size));
  appendFilterParam(sp, 'userId', f.userId, false);
  appendFilterParam(sp, 'username', f.username, false);
  appendFilterParam(sp, 'email', f.email, false);
  appendFilterParam(sp, 'accountStatus', f.accountStatus, false);
  appendFilterParam(sp, 'roleName', f.roleName, false);
  appendFilterParam(sp, 'departmentId', f.departmentId, false);
  appendFilterParam(sp, 'phone', f.phone, false);
  appendFilterParam(sp, 'createdFrom', f.createdFrom, true);
  appendFilterParam(sp, 'createdTo', f.createdTo, true);
  appendFilterParam(sp, 'lastLoginFrom', f.lastLoginFrom, true);
  appendFilterParam(sp, 'lastLoginTo', f.lastLoginTo, true);
  appendFilterParam(sp, 'validPeriodFrom', f.validPeriodFrom, true);
  appendFilterParam(sp, 'validPeriodTo', f.validPeriodTo, true);
  if (sort != null) {
    sp.set('sortBy', sort.sortBy);
    sp.set('sortDir', sort.sortDir);
  }
  return sp.toString();
}

/**
 * @param searchSeq 검색/초기화 클릭마다 증가시키면 조건 문자열이 같아도 서버를 다시 조회한다.
 */
export function useAdminUsers(
  page: number,
  size: number,
  filters: UserAdminFilterState,
  searchSeq = 0,
  sort: UserServerSort | null = null,
  enabled = true,
) {
  const qs = buildUserQueryString(page, size, filters, sort);
  return useQuery({
    queryKey: ['author-users', searchSeq, page, size, qs, sort?.sortBy ?? '', sort?.sortDir ?? ''],
    queryFn: () => apiFetchJson<SearchResultResponse<AdminUserResponse>>(`/api/admin/system/users?${qs}`),
    staleTime: 0,
    enabled,
  });
}
