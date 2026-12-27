import type {
  AuditLogFilterState,
  AuditLogScopeParam,
  ExportDownloadLogFilterState,
} from '@/features/logs/audit/types';
import { toIsoQueryParam } from '@/shared/lib/date-time';

/** 감사 로그 필터용 고정 선택지 (백엔드 AuditAspect 리소스 타입·HTTP·역할 등과 맞춤) */
export const AUDIT_HTTP_METHOD_OPTIONS = [
  { value: '', label: '(전체)' },
  { value: 'GET', label: 'GET' },
  { value: 'POST', label: 'POST' },
  { value: 'PUT', label: 'PUT' },
  { value: 'PATCH', label: 'PATCH' },
  { value: 'DELETE', label: 'DELETE' },
  { value: 'HEAD', label: 'HEAD' },
  { value: 'OPTIONS', label: 'OPTIONS' },
] as const;

/** Controller 단순명 기반 (…Controller 제거 후 대문자) */
export const AUDIT_RESOURCE_TYPE_OPTIONS = [
  { value: '', label: '(전체)' },
  { value: 'CONTENT', label: '콘텐츠 (CONTENT)' },
  { value: 'AUTH', label: '인증 (AUTH)' },
  { value: 'STORAGE', label: '스토리지 (STORAGE)' },
  { value: 'AUDIT', label: '감사 (AUDIT)' },
  { value: 'ADMINUSER', label: '관리자 사용자 (ADMINUSER)' },
] as const;

export const AUDIT_ROLE_OPTIONS = [
  { value: '', label: '(전체)' },
  { value: 'ROLE_SUPER_ADMIN', label: '최고 관리자' },
  { value: 'ROLE_EDITOR', label: '편집자' },
  { value: 'ROLE_REVIEWER', label: '검토자' },
  { value: 'ROLE_AUTHOR', label: '작성자' },
  { value: 'ROLE_VIEWER', label: '열람자' },
] as const;

export const AUDIT_SUCCESS_OPTIONS = [
  { value: '', label: '(전체)' },
  { value: 'true', label: '성공' },
  { value: 'false', label: '실패' },
] as const;

/** 접근 로그 "유형" 필터 */
export const AUDIT_ACCESS_TYPE_OPTIONS = [
  { value: '', label: '(전체)' },
  { value: 'LOGIN', label: '로그인' },
  { value: 'LOGOUT', label: '로그아웃' },
  { value: 'FORCED_LOGIN', label: '강제로그인' },
] as const;

export const AUDIT_RESPONSE_STATUS_OPTIONS = [
  { value: '', label: '(전체)' },
  { value: '200', label: '200' },
  { value: '201', label: '201' },
  { value: '400', label: '400' },
  { value: '401', label: '401' },
  { value: '403', label: '403' },
  { value: '404', label: '404' },
  { value: '429', label: '429' },
  { value: '500', label: '500' },
  { value: '502', label: '502' },
] as const;

function appendTrimIfNonEmpty(
  body: Record<string, unknown>,
  key: string,
  value: string,
): void {
  const t = value.trim();
  if (t.length > 0) {
    // eslint-disable-next-line security/detect-object-injection -- key is a fixed literal from each call site
    body[key] = t;
  }
}

function appendFiniteNumberIfPresent(
  body: Record<string, unknown>,
  key: string,
  raw: string,
): void {
  const t = raw.trim();
  if (t.length === 0) {
    return;
  }
  const n = Number(t);
  if (!Number.isNaN(n)) {
    // eslint-disable-next-line security/detect-object-injection -- key is a fixed literal from each call site
    body[key] = n;
  }
}

function appendIsoIfNonEmpty(
  body: Record<string, unknown>,
  key: string,
  raw: string,
): void {
  const v = toIsoQueryParam(raw);
  if (v.length > 0) {
    // eslint-disable-next-line security/detect-object-injection -- key is a fixed literal from each call site
    body[key] = v;
  }
}

function appendAuditNumericFilters(
  body: Record<string, unknown>,
  f: AuditLogFilterState,
): void {
  appendFiniteNumberIfPresent(body, 'resourceId', f.resourceId);
  appendFiniteNumberIfPresent(body, 'responseStatus', f.responseStatus);
}

function appendAuditStringFilters(body: Record<string, unknown>, f: AuditLogFilterState): void {
  appendTrimIfNonEmpty(body, 'accessType', f.accessType);
  appendTrimIfNonEmpty(body, 'username', f.username);
  appendTrimIfNonEmpty(body, 'cmsUsername', f.cmsUsername);
  appendTrimIfNonEmpty(body, 'role', f.role);
  appendTrimIfNonEmpty(body, 'actionType', f.actionType);
  appendTrimIfNonEmpty(body, 'resourceType', f.resourceType);
  appendTrimIfNonEmpty(body, 'resourceSlug', f.resourceSlug);
  appendTrimIfNonEmpty(body, 'requestUri', f.requestUri);
  appendTrimIfNonEmpty(body, 'httpMethod', f.httpMethod);
  appendTrimIfNonEmpty(body, 'clientIp', f.clientIp);
  appendTrimIfNonEmpty(body, 'userAgent', f.userAgent);
  appendTrimIfNonEmpty(body, 'traceId', f.traceId);
  appendTrimIfNonEmpty(body, 'errorCode', f.errorCode);
  appendTrimIfNonEmpty(body, 'errorMessage', f.errorMessage);
}

function appendAuditSuccess(body: Record<string, unknown>, f: AuditLogFilterState): void {
  const st = f.success.trim();
  if (st === 'true') {
    body.success = true;
  }
  if (st === 'false') {
    body.success = false;
  }
}

/** 감사 로그 내보내기 POST 바디 (Jackson → AuditExportRequest). */
export function buildAuditExportBody(
  mode: 'PAGE' | 'FILTERED_ALL',
  reason: string,
  page: number,
  pageSize: number,
  f: AuditLogFilterState,
  scope: AuditLogScopeParam = 'ALL',
  sort: Readonly<{ sortBy: string; sortDir: 'asc' | 'desc' }> | null = null,
): Record<string, unknown> {
  const body: Record<string, unknown> = { reason, mode };
  if (scope !== 'ALL') {
    body.scope = scope;
  }
  if (mode === 'PAGE') {
    body.page = page;
    body.pageSize = pageSize;
  }

  appendAuditNumericFilters(body, f);
  appendAuditStringFilters(body, f);
  appendAuditSuccess(body, f);
  appendIsoIfNonEmpty(body, 'from', f.from);
  appendIsoIfNonEmpty(body, 'to', f.to);

  if (sort != null && sort.sortBy.trim().length > 0) {
    body.sortBy = sort.sortBy;
    body.sortDir = sort.sortDir;
  }

  return body;
}

/** 내보내기 유형 (ExportType.name) */
export const EXPORT_TYPE_FILTER_OPTIONS = [
  { value: '', label: '전체' },
  { value: 'AUDIT_LOG', label: '감사 로그' },
  { value: 'USER_ADMIN', label: '사용자 관리' },
  { value: 'INBOX', label: '인박스' },
  { value: 'DOWNLOAD_EXPORT_LOG', label: '다운로드 이력' },
] as const;

export const EXPORT_SUCCESS_FILTER_OPTIONS = [
  { value: '', label: '전체' },
  { value: 'true', label: '성공' },
  { value: 'false', label: '실패' },
] as const;

export const EXPORT_DOWNLOAD_MODE_OPTIONS = [
  { value: '', label: '전체' },
  { value: 'PAGE', label: '현재 페이지' },
  { value: 'FILTERED_ALL', label: '필터 전체' },
] as const;

export const EXPORT_FILE_FORMAT_OPTIONS = [
  { value: '', label: '전체' },
  { value: 'XLSX', label: 'XLSX' },
  { value: 'CSV', label: 'CSV' },
] as const;

export type ExportDownloadLogsExportPayload = Readonly<{
  mode: 'PAGE' | 'FILTERED_ALL';
  reason: string;
  page: number;
  pageSize: number;
  filters: ExportDownloadLogFilterState;
}>;

function parseIntDigits(raw: string): number | null {
  const t = raw.trim();
  if (t.length === 0 || !/^-?\d+$/.test(t)) {
    return null;
  }
  return Number.parseInt(t, 10);
}

function appendTrimmedStringFields(
  body: Record<string, unknown>,
  f: ExportDownloadLogFilterState,
): void {
  const et = f.exportType.trim();
  if (et.length > 0) {
    body.exportType = et;
  }
  const dm = f.downloadMode.trim();
  if (dm.length > 0) {
    body.downloadMode = dm;
  }
  const ff = f.fileFormat.trim();
  if (ff.length > 0) {
    body.fileFormat = ff;
  }
  const rs = f.reasonContains.trim();
  if (rs.length > 0) {
    body.reasonContains = rs;
  }
  const un = f.usernameContains.trim();
  if (un.length > 0) {
    body.usernameContains = un;
  }
  const rn = f.roleNameContains.trim();
  if (rn.length > 0) {
    body.roleNameContains = rn;
  }
  const fs = f.filterSnapshotContains.trim();
  if (fs.length > 0) {
    body.filterSnapshotContains = fs;
  }
}

function appendOptionalIntFields(
  body: Record<string, unknown>,
  f: ExportDownloadLogFilterState,
): void {
  const idNum = parseIntDigits(f.id);
  if (idNum != null) {
    body.id = idNum;
  }
  const userIdTrim = f.userId.trim();
  if (userIdTrim.length > 0) {
    body.userId = userIdTrim;
  }
  const rc = parseIntDigits(f.rowCountEq);
  if (rc != null) {
    body.rowCountEq = rc;
  }
  const thMin = parseIntDigits(f.thresholdMin);
  if (thMin != null) {
    body.thresholdMin = thMin;
  }
  const thMax = parseIntDigits(f.thresholdMax);
  if (thMax != null) {
    body.thresholdMax = thMax;
  }
}

function appendSuccessAndDateFilters(
  body: Record<string, unknown>,
  f: ExportDownloadLogFilterState,
): void {
  if (f.success === 'true') {
    body.success = true;
  }
  if (f.success === 'false') {
    body.success = false;
  }
  const fromIso = toIsoQueryParam(f.from);
  if (fromIso.length > 0) {
    body.from = fromIso;
  }
  const toIso = toIsoQueryParam(f.to);
  if (toIso.length > 0) {
    body.to = toIso;
  }
}

function appendFilterFields(body: Record<string, unknown>, f: ExportDownloadLogFilterState): void {
  appendTrimmedStringFields(body, f);
  appendOptionalIntFields(body, f);
  appendSuccessAndDateFilters(body, f);
}

/** 다운로드 이력 내보내기 POST 바디 (Jackson → ExportDownloadLogExportRequest). */
export function buildExportDownloadLogsBody(
  p: ExportDownloadLogsExportPayload,
): Record<string, unknown> {
  const body: Record<string, unknown> = { reason: p.reason, mode: p.mode };
  if (p.mode === 'PAGE') {
    body.page = p.page;
    body.pageSize = p.pageSize;
  }
  appendFilterFields(body, p.filters);
  return body;
}
