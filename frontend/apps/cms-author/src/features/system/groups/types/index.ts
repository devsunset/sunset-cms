/** 그룹(테넌트) 관리 행 — 백엔드 `TenantGroupRow`와 동일 계약. */
export type GroupResponse = Readonly<{
  id: number;
  /** 그룹 코드(대문자 영문·언더스코어, 등록 후 변경 불가) */
  code: string;
  name: string;
  description: string | null;
  enabled: boolean;
  sortOrder: number;
  /** 소속 사용자 수(멤버십 + 레거시 기본 그룹 소속 합산) */
  memberCount: number;
  /** 이 그룹을 기본 그룹으로 지정한 사용자 수 */
  defaultMemberCount: number;
  /** 자산 저장소 그룹 동일 코드의 자산 수(휴지통 포함) */
  assetCount: number;
  /** 하위 코드 수 */
  childCount: number;
  /** 그룹 추가 권한 건수 */
  permissionCount: number;
  createdAt: string;
  updatedAt: string;
}>;

/** 그룹 소속 사용자 행 — 백엔드 `TenantGroupMemberRow`와 동일 계약. */
export type GroupMemberResponse = Readonly<{
  userId: string;
  username: string | null;
  email: string | null;
  roleId: string;
  accountStatus: string;
  isDefault: boolean;
  joinedAt: string | null;
}>;

export type GroupCreateRequest = Readonly<{
  code: string;
  name: string;
  description?: string | null;
  enabled?: boolean;
  sortOrder?: number | null;
}>;

export type GroupPatchRequest = Readonly<{
  name?: string;
  description?: string | null;
  enabled?: boolean;
  sortOrder?: number;
}>;

/** 그룹 추가 후보(미소속 사용자) 행 — 백엔드 `TenantGroupCandidateRow`와 동일 계약. */
export type GroupCandidateResponse = Readonly<{
  userId: string;
  username: string | null;
  email: string | null;
  roleId: string;
  accountStatus: string;
  /** 현재 소속 그룹 수 */
  groupCount: number;
  /** 현재 기본 그룹명(없으면 null) */
  defaultGroupName: string | null;
}>;

/** 구성원 추가·제거·기본 지정 결과 — 백엔드 `TenantGroupMemberChangeResponse`. */
export type GroupMemberChangeResponse = Readonly<{
  groupId: number;
  addedCount: number;
  alreadyMemberCount: number;
  removedCount: number;
  memberCount: number;
}>;

export type GroupPermissionAction =
  | 'READ'
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'EXPORT_EXCEL'
  | 'PUBLISH'
  | 'APPROVE';

/** 그룹 추가 권한 한 건 — 소속 사용자는 역할 권한에 더해 이 권한을 갖는다. */
export type GroupPermissionItem = Readonly<{
  resourceCode: string;
  action: GroupPermissionAction;
}>;

/** 부여 가능한 리소스 카탈로그 한 행. */
export type GroupPermissionCatalogItem = Readonly<{
  resourceCode: string;
  /** 이 리소스를 쓰는 메뉴명 목록(쉼표 구분, 메뉴에 없으면 null) */
  menuLabels: string | null;
  groupLabels: string | null;
  supportsExport: boolean;
}>;

export type GroupPermissionsResponse = Readonly<{
  groupId: number;
  groupCode: string;
  enabled: boolean;
  permissions: GroupPermissionItem[];
  catalog: GroupPermissionCatalogItem[];
}>;
