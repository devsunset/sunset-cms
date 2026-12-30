/** Author API 사용자 상세 (목록 + 역할 식별자) */
export interface AdminUserDetail extends AdminUserResponse {
  roleId: string;
  groups: AdminUserGroupMembership[];
}

export type AdminUserGroupMembership = Readonly<{
  groupId: number;
  groupCode: string;
  groupName: string;
  isDefault: boolean;
}>;

export type AdminGroupOption = Readonly<{
  id: number;
  code: string;
  name: string;
}>;

export type AdminUserRoleOption = Readonly<{
  id: string;
  name: string;
  label: string;
}>;

/** Author API 사용자 목록 행 */
export interface AdminUserResponse {
  /** 목록 조회 시 API가 SQL(ROW_NUMBER 등)으로 내려주는 표시 번호 */
  listNo?: number | null;
  /** 로그인 ID (PK, cms_user.userid) */
  userId: string;
  /** 화면에 표시하는 사용자명(사람 이름) */
  username: string | null;
  email: string | null;
  accountStatus: string;
  roleName: string;
  departmentId: number | null;
  departmentCode: string | null;
  departmentName: string | null;
  phone: string | null;
  lastLoginAt: string | null;
  validFrom: string;
  validUntil: string;
  createdAt: string;
  updatedAt: string;
}

export type AdminDepartmentOption = Readonly<{
  id: number;
  code: string;
  name: string;
}>;

export interface UserAdminFilterState {
  userId: string;
  username: string;
  email: string;
  accountStatus: string;
  roleName: string;
  departmentId: string;
  phone: string;
  createdFrom: string;
  createdTo: string;
  lastLoginFrom: string;
  lastLoginTo: string;
  /** 계정 유효 기간 검색: 이 구간과 [validFrom, validUntil] 이 겹치는 사용자만 */
  validPeriodFrom: string;
  validPeriodTo: string;
}

/** POST `/api/admin/system/users` 요청 바디 (Jackson → AdminUserCreateRequest) */
export type AdminUserCreatePayload = Readonly<{
  userId: string;
  username?: string;
  /** 이메일이 없을 때만 필수(관리자 지정). 이메일이 있으면 서버가 임시 비밀번호 발급 */
  password?: string;
  email?: string;
  accountStatus: string;
  roleId: string;
  departmentId?: number;
  phone?: string;
  validFrom?: string;
  validUntil?: string;
  groupIds?: number[];
  defaultGroupId?: number;
}>;

export const EMPTY_USER_FILTERS: UserAdminFilterState = {
  userId: '',
  username: '',
  email: '',
  accountStatus: '',
  roleName: '',
  departmentId: '',
  phone: '',
  createdFrom: '',
  createdTo: '',
  lastLoginFrom: '',
  lastLoginTo: '',
  validPeriodFrom: '',
  validPeriodTo: '',
};
