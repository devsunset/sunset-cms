import type { UserAdminFilterState } from '@/features/system/user/types';
import { toIsoQueryParam } from '@/shared/lib/date-time';

type UserCreateDraft = Readonly<{
  userId: string;
  username: string;
  email: string;
  accountStatus: string;
  roleId: string;
  departmentId: string;
  phone: string;
  validFrom: string;
  validUntil: string;
  groupIds: number[];
  defaultGroupId: number | null;
}>;

/** 사용자 계정 상태 (init.sql / 백엔드 고정값) */
export const USER_ACCOUNT_STATUS_OPTIONS = [
  { value: '', label: '(전체)' },
  { value: 'ACTIVE', label: '활성 (ACTIVE)' },
  { value: 'DORMANT', label: '휴면 (DORMANT)' },
  { value: 'SUSPENDED', label: '정지 (SUSPENDED)' },
  { value: 'WITHDRAWN', label: '탈퇴 (WITHDRAWN)' },
  { value: 'LOCKED', label: '잠금 (LOCKED)' },
] as const;

export const USER_ROLE_NAME_OPTIONS = [
  { value: '', label: '(전체)' },
  { value: 'SUPER_ADMIN', label: '최고 관리자' },
  { value: 'EDITOR', label: '편집자' },
  { value: 'REVIEWER', label: '검토자' },
  { value: 'AUTHOR', label: '작성자' },
  { value: 'VIEWER', label: '열람자' },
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

function appendUserStringFilters(body: Record<string, unknown>, f: UserAdminFilterState): void {
  appendTrimIfNonEmpty(body, 'userId', f.userId);
  appendTrimIfNonEmpty(body, 'username', f.username);
  appendTrimIfNonEmpty(body, 'email', f.email);
  appendTrimIfNonEmpty(body, 'accountStatus', f.accountStatus);
  appendTrimIfNonEmpty(body, 'roleName', f.roleName);
  appendTrimIfNonEmpty(body, 'departmentId', f.departmentId);
  appendTrimIfNonEmpty(body, 'phone', f.phone);
}

function appendUserDateRangeFilters(body: Record<string, unknown>, f: UserAdminFilterState): void {
  appendIsoIfNonEmpty(body, 'createdFrom', f.createdFrom);
  appendIsoIfNonEmpty(body, 'createdTo', f.createdTo);
  appendIsoIfNonEmpty(body, 'lastLoginFrom', f.lastLoginFrom);
  appendIsoIfNonEmpty(body, 'lastLoginTo', f.lastLoginTo);
  appendIsoIfNonEmpty(body, 'validPeriodFrom', f.validPeriodFrom);
  appendIsoIfNonEmpty(body, 'validPeriodTo', f.validPeriodTo);
}

/** 사용자 목록 내보내기 POST 바디 (Jackson → UserListExportRequest). */
export function buildUserExportBody(
  mode: 'PAGE' | 'FILTERED_ALL',
  reason: string,
  page: number,
  pageSize: number,
  f: UserAdminFilterState,
): Record<string, unknown> {
  const body: Record<string, unknown> = { reason, mode };
  if (mode === 'PAGE') {
    body.page = page;
    body.pageSize = pageSize;
  }

  appendUserStringFilters(body, f);
  appendUserDateRangeFilters(body, f);

  return body;
}

/** 신규 사용자 등록 POST 바디 (Jackson → AdminUserCreateRequest). */
export function buildAdminUserCreateBody(draft: UserCreateDraft): Record<string, unknown> {
  const body: Record<string, unknown> = {
    userId: draft.userId.trim(),
    username: draft.username.trim(),
    email: draft.email.trim(),
    accountStatus: draft.accountStatus,
    roleId: draft.roleId.trim(),
  };
  const deptId = draft.departmentId.trim();
  if (deptId.length > 0) {
    body.departmentId = Number(deptId);
  }
  appendTrimIfNonEmpty(body, 'phone', draft.phone);
  const vf = toIsoQueryParam(draft.validFrom);
  if (vf.length > 0) {
    body.validFrom = vf;
  }
  const vu = toIsoQueryParam(draft.validUntil);
  if (vu.length > 0) {
    body.validUntil = vu;
  }
  if (draft.groupIds.length > 0) {
    body.groupIds = draft.groupIds;
    if (draft.defaultGroupId != null) {
      body.defaultGroupId = draft.defaultGroupId;
    }
  }
  return body;
}
