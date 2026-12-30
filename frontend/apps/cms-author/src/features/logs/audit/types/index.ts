/** 목록·내보내기 API scope (백엔드 GET/POST `scope`). 'ALL'은 scope 미전달(전체)로 처리. */
export type AuditLogScopeParam = 'WORK' | 'ACCESS' | 'ALL';

/** Author API 감사 로그 행 (Jackson camelCase) */
export interface AuditLogResponse {
  /** 목록 조회 시 API가 SQL(ROW_NUMBER 등)으로 내려주는 표시 번호 */
  listNo?: number | null;
  id: number;
  userId: string | null;
  username: string | null;
  /** cms_user.username 조인·COALESCE 결과 (API 필드명 cmsUsername) */
  cmsUsername: string | null;
  role: string | null;
  actionType: string;
  resourceType: string;
  resourceId: number | null;
  resourceSlug: string | null;
  requestUri: string | null;
  httpMethod: string | null;
  clientIp: string | null;
  userAgent: string | null;
  success: boolean;
  responseStatus: number | null;
  errorCode: string | null;
  errorMessage: string | null;
  stackTrace: string | null;
  traceId: string | null;
  elapsedMs: number | null;
  createdAt: string;
  updatedAt: string | null;
  /** 접근 로그 목록에서 파생되는 타입 (LOGIN/LOGOUT) */
  accessEventType?: 'LOGIN' | 'LOGOUT' | null;
  /** 접근 로그 목록에서만 제공 (로그인 강제 여부) */
  loginForced?: boolean | null;
  /** 단건 조회 시에만 채워짐(목록 API에서는 미포함) */
  requestSnapshot?: string | null;
  responseSnapshot?: string | null;
}

export interface AuditLogFilterState {
  /** 접근 로그 전용: LOGIN / LOGOUT / FORCED_LOGIN */
  accessType: string;
  /** 로그인 ID (감사 로그 al.username) 부분 일치 */
  username: string;
  /** cms_user.username 부분 일치 */
  cmsUsername: string;
  role: string;
  actionType: string;
  resourceType: string;
  resourceId: string;
  resourceSlug: string;
  requestUri: string;
  httpMethod: string;
  clientIp: string;
  userAgent: string;
  success: string;
  responseStatus: string;
  traceId: string;
  errorCode: string;
  errorMessage: string;
  from: string;
  to: string;
}

export const EMPTY_AUDIT_FILTERS: AuditLogFilterState = {
  accessType: '',
  username: '',
  cmsUsername: '',
  role: '',
  actionType: '',
  resourceType: '',
  resourceId: '',
  resourceSlug: '',
  requestUri: '',
  httpMethod: '',
  clientIp: '',
  userAgent: '',
  success: '',
  responseStatus: '',
  traceId: '',
  errorCode: '',
  errorMessage: '',
  from: '',
  to: '',
};

/** 다운로드 이력 API 행 */
export interface ExportDownloadLogResponse {
  id: number;
  exportType: string;
  downloadMode: string;
  reason: string;
  fileFormat: string;
  rowCount: number;
  thresholdUsed: number | null;
  filterSnapshotJson: string | null;
  pageIndex: number | null;
  pageSize: number | null;
  userId: string | null;
  username: string | null;
  roleName: string | null;
  clientIp: string | null;
  userAgent: string | null;
  createdAt: string;
  durationMs: number | null;
  success: boolean;
  errorMessage: string | null;
}

/** 다운로드 이력 목록 검색 필터 (소요 ms 제외) */
export interface ExportDownloadLogFilterState {
  exportType: string;
  success: string;
  usernameContains: string;
  roleNameContains: string;
  from: string;
  to: string;
  id: string;
  userId: string;
  downloadMode: string;
  fileFormat: string;
  rowCountEq: string;
  thresholdMin: string;
  thresholdMax: string;
  reasonContains: string;
  filterSnapshotContains: string;
}

export const EMPTY_EXPORT_DOWNLOAD_FILTERS: ExportDownloadLogFilterState = {
  exportType: '',
  success: '',
  usernameContains: '',
  roleNameContains: '',
  from: '',
  to: '',
  id: '',
  userId: '',
  downloadMode: '',
  fileFormat: '',
  rowCountEq: '',
  thresholdMin: '',
  thresholdMax: '',
  reasonContains: '',
  filterSnapshotContains: '',
};
