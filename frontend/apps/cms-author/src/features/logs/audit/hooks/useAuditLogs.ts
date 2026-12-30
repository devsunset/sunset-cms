'use client';

import type {
  AuditLogFilterState,
  AuditLogResponse,
  AuditLogScopeParam,
  ExportDownloadLogFilterState,
  ExportDownloadLogResponse,
} from '@/features/logs/audit/types';
import { toIsoQueryParam } from '@/shared/lib/date-time';
import type { SearchResultResponse } from '@/shared/types/search-result-response';

import { apiFetchJson } from '@sunset/api-common';
import { useQuery } from '@tanstack/react-query';

type ServerSortDirection = 'asc' | 'desc';
type ServerSort = Readonly<{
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

function buildAuditQueryString(
  page: number,
  size: number,
  f: AuditLogFilterState,
  sort: ServerSort | null,
  scope: AuditLogScopeParam,
): string {
  const sp = new URLSearchParams();
  sp.set('page', String(page));
  sp.set('size', String(size));
  if (scope !== 'ALL') {
    sp.set('scope', scope);
  }
  appendFilterParam(sp, 'accessType', f.accessType, false);
  appendFilterParam(sp, 'username', f.username, false);
  appendFilterParam(sp, 'cmsUsername', f.cmsUsername, false);
  appendFilterParam(sp, 'role', f.role, false);
  appendFilterParam(sp, 'actionType', f.actionType, false);
  appendFilterParam(sp, 'resourceType', f.resourceType, false);
  appendFilterParam(sp, 'resourceId', f.resourceId, false);
  appendFilterParam(sp, 'resourceSlug', f.resourceSlug, false);
  appendFilterParam(sp, 'requestUri', f.requestUri, false);
  appendFilterParam(sp, 'httpMethod', f.httpMethod, false);
  appendFilterParam(sp, 'clientIp', f.clientIp, false);
  appendFilterParam(sp, 'userAgent', f.userAgent, false);
  appendFilterParam(sp, 'success', f.success, false);
  appendFilterParam(sp, 'responseStatus', f.responseStatus, false);
  appendFilterParam(sp, 'traceId', f.traceId, false);
  appendFilterParam(sp, 'errorCode', f.errorCode, false);
  appendFilterParam(sp, 'errorMessage', f.errorMessage, false);
  appendFilterParam(sp, 'from', f.from, true);
  appendFilterParam(sp, 'to', f.to, true);
  if (sort != null) {
    sp.set('sortBy', sort.sortBy);
    sp.set('sortDir', sort.sortDir);
  }
  return sp.toString();
}

/**
 * @param searchSeq 검색/초기화 클릭마다 증가시키면 조건 문자열이 같아도 서버를 다시 조회한다.
 * @param scope WORK: 로그인·로그아웃 제외, ACCESS: 로그인·로그아웃만
 */
export function useAuditLogs(
  page: number,
  size: number,
  filters: AuditLogFilterState,
  searchSeq = 0,
  sort: ServerSort | null = null,
  scope: AuditLogScopeParam = 'ALL',
) {
  const qs = buildAuditQueryString(page, size, filters, sort, scope);
  return useQuery({
    queryKey: [
      'author-audit-logs',
      scope,
      searchSeq,
      page,
      size,
      qs,
      sort?.sortBy ?? '',
      sort?.sortDir ?? '',
    ],
    queryFn: () => apiFetchJson<SearchResultResponse<AuditLogResponse>>(`/api/admin/logs/audit-logs?${qs}`),
    staleTime: 0,
  });
}

function appendNumericParam(sp: URLSearchParams, key: string, raw: string): void {
  const t = raw.trim();
  if (t.length === 0) {
    return;
  }
  if (/^-?\d+$/.test(t)) {
    sp.set(key, t);
  }
}

function buildExportDownloadLogQueryString(
  page: number,
  size: number,
  f: ExportDownloadLogFilterState,
  sort: ServerSort | null,
): string {
  const sp = new URLSearchParams();
  sp.set('page', String(page));
  sp.set('size', String(size));
  appendFilterParam(sp, 'exportType', f.exportType, false);
  if (f.success === 'true' || f.success === 'false') {
    sp.set('success', f.success);
  }
  appendNumericParam(sp, 'id', f.id);
  appendFilterParam(sp, 'userId', f.userId, false);
  appendFilterParam(sp, 'downloadMode', f.downloadMode, false);
  appendFilterParam(sp, 'fileFormat', f.fileFormat, false);
  appendNumericParam(sp, 'rowCountEq', f.rowCountEq);
  appendNumericParam(sp, 'thresholdMin', f.thresholdMin);
  appendNumericParam(sp, 'thresholdMax', f.thresholdMax);
  appendFilterParam(sp, 'reasonContains', f.reasonContains, false);
  appendFilterParam(sp, 'usernameContains', f.usernameContains, false);
  appendFilterParam(sp, 'roleNameContains', f.roleNameContains, false);
  appendFilterParam(sp, 'filterSnapshotContains', f.filterSnapshotContains, false);
  appendFilterParam(sp, 'from', f.from, true);
  appendFilterParam(sp, 'to', f.to, true);
  if (sort != null) {
    sp.set('sortBy', sort.sortBy);
    sp.set('sortDir', sort.sortDir);
  }
  return sp.toString();
}

/**
 * @param searchSeq 검색/초기화 클릭마다 증가시키면 조건 문자열이 같아도 서버를 다시 조회한다.
 */
export function useExportDownloadLogs(
  page: number,
  size: number,
  filters: ExportDownloadLogFilterState,
  searchSeq = 0,
  sort: ServerSort | null = null,
) {
  const qs = buildExportDownloadLogQueryString(page, size, filters, sort);
  return useQuery({
    queryKey: ['export-download-logs', searchSeq, page, size, qs, sort?.sortBy ?? '', sort?.sortDir ?? ''],
    queryFn: () => apiFetchJson<SearchResultResponse<ExportDownloadLogResponse>>(`/api/admin/logs/export-download-logs?${qs}`),
    staleTime: 0,
  });
}
