'use client';

import type { AccountRequestFilterState, AccountRequestResponse } from '@/features/system/request/types';
import { toIsoQueryParam } from '@/shared/lib/date-time';
import type { SearchResultResponse } from '@/shared/types/search-result-response';

import { apiFetchJson } from '@sunset/api-common';
import { useQuery } from '@tanstack/react-query';

function appendParam(sp: URLSearchParams, key: string, raw: string, isDateTime: boolean): void {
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

function buildQueryString(page: number, size: number, f: AccountRequestFilterState): string {
  const sp = new URLSearchParams();
  sp.set('page', String(page));
  sp.set('size', String(size));
  const st = f.status.trim();
  if (st.length > 0) {
    sp.set('status', st);
  }
  appendParam(sp, 'requestedUserid', f.requestedUserid, false);
  appendParam(sp, 'username', f.username, false);
  appendParam(sp, 'email', f.email, false);
  appendParam(sp, 'phone', f.phone, false);
  appendParam(sp, 'createdFrom', f.createdFrom, true);
  appendParam(sp, 'createdTo', f.createdTo, true);
  return sp.toString();
}

export function useAccountRequests(
  page: number,
  pageSize: number,
  applied: AccountRequestFilterState,
  searchSeq: number,
) {
  const qs = buildQueryString(page, pageSize, applied);
  return useQuery({
    queryKey: ['account-requests', page, pageSize, applied, searchSeq],
    queryFn: () =>
      apiFetchJson<SearchResultResponse<AccountRequestResponse>>(`/api/admin/system/requests?${qs}`),
  });
}
