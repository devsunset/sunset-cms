'use client';

import { deployQueueSortingToQueryParams } from '@/features/content/deploy/lib/deploy-queue-sort';
import type {
  DeployDetailResponse,
  DeployQueueFilterState,
  DeployQueueResponse,
  DeployQueueSummaryResponse,
} from '@/features/content/deploy/types';
import { toIsoQueryParam } from '@/shared/lib/date-time';
import type { SearchResultResponse } from '@/shared/types/search-result-response';

import { apiFetchJson } from '@sunset/api-common';
import { useQuery } from '@tanstack/react-query';
import type { SortingState } from '@tanstack/react-table';

export type DeployQueueQuickScope = 'ALL' | 'MY_REQUESTS' | 'MY_APPROVALS';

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

function applyQuickScopeParams(sp: URLSearchParams, scope: DeployQueueQuickScope): void {
  if (scope === 'MY_REQUESTS') {
    sp.set('myRequested', 'true');
  } else if (scope === 'MY_APPROVALS') {
    sp.set('myApprovals', 'true');
  }
}

function buildSummaryQueryString(f: DeployQueueFilterState, scope: DeployQueueQuickScope): string {
  const sp = new URLSearchParams();
  appendParam(sp, 'requestType', f.requestType, false);
  appendParam(sp, 'priority', f.priority, false);
  appendParam(sp, 'requestedFrom', f.requestedFrom, true);
  appendParam(sp, 'requestedTo', f.requestedTo, true);
  appendParam(sp, 'requesterQuery', f.requesterQuery, false);
  appendParam(sp, 'contentTitleQuery', f.contentTitleQuery, false);
  appendParam(sp, 'approverNameQuery', f.approverNameQuery, false);
  appendParam(sp, 'stageNo', f.stageNo, false);
  applyQuickScopeParams(sp, scope);
  return sp.toString();
}

function buildListQueryString(
  page: number,
  size: number,
  f: DeployQueueFilterState,
  sorting: SortingState,
  scope: DeployQueueQuickScope,
): string {
  const sp = new URLSearchParams();
  sp.set('page', String(page));
  sp.set('size', String(size));
  appendParam(sp, 'status', f.status, false);
  appendParam(sp, 'requestType', f.requestType, false);
  appendParam(sp, 'priority', f.priority, false);
  appendParam(sp, 'requestedFrom', f.requestedFrom, true);
  appendParam(sp, 'requestedTo', f.requestedTo, true);
  appendParam(sp, 'requesterQuery', f.requesterQuery, false);
  appendParam(sp, 'contentTitleQuery', f.contentTitleQuery, false);
  appendParam(sp, 'approverNameQuery', f.approverNameQuery, false);
  appendParam(sp, 'stageNo', f.stageNo, false);
  applyQuickScopeParams(sp, scope);
  const { sortBy, sortDir } = deployQueueSortingToQueryParams(sorting);
  sp.set('sortBy', sortBy);
  sp.set('sortDir', sortDir);
  return sp.toString();
}

export function useDeployQueueSummary(
  applied: DeployQueueFilterState,
  searchSeq: number,
  enabled: boolean,
  quickScope: DeployQueueQuickScope,
) {
  const qs = buildSummaryQueryString(applied, quickScope);
  return useQuery({
    queryKey: [
      'deploy-queue-summary',
      applied.requestType,
      applied.priority,
      applied.requestedFrom,
      applied.requestedTo,
      applied.requesterQuery,
      applied.contentTitleQuery,
      applied.approverNameQuery,
      applied.stageNo,
      quickScope,
      searchSeq,
    ],
    queryFn: () =>
      apiFetchJson<DeployQueueSummaryResponse>(`/api/admin/content/deploy/queue/summary?${qs}`, {
        credentials: 'same-origin',
      }),
    enabled,
  });
}

export function useDeployDetail(requestId: number | null, open: boolean) {
  const enabled = open && requestId != null && requestId > 0;
  return useQuery({
    queryKey: ['deploy-detail', requestId],
    queryFn: async () => {
      const res = await apiFetchJson<DeployDetailResponse>(`/api/admin/content/deploy/${requestId}`, {
        credentials: 'same-origin',
      });
      if (!res.success || res.data == null) {
        throw new Error(res.message || '발행 요청 상세를 불러오지 못했습니다.');
      }
      return res.data;
    },
    enabled,
  });
}

export function useDeployQueueList(
  page: number,
  pageSize: number,
  applied: DeployQueueFilterState,
  sorting: SortingState,
  searchSeq: number,
  enabled: boolean,
  quickScope: DeployQueueQuickScope,
) {
  const qs = buildListQueryString(page, pageSize, applied, sorting, quickScope);
  return useQuery({
    queryKey: ['deploy-queue', page, pageSize, applied, sorting, quickScope, searchSeq],
    queryFn: () =>
      apiFetchJson<SearchResultResponse<DeployQueueResponse>>(`/api/admin/content/deploy/queue?${qs}`, {
        credentials: 'same-origin',
      }),
    enabled,
  });
}
