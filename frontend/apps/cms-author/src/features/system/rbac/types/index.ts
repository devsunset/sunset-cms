/** 백엔드 RbacMenuItemResponse / CmsMenuRow(관리 목록) */
export type RbacMenuItemResponse = Readonly<{
  id?: number;
  groupLabel: string;
  groupSortOrder: number;
  sortOrder: number;
  label: string;
  href: string;
  iconKey: string;
  /** 관리 화면 제목 아래 안내 문구 */
  description?: string;
  enabled?: boolean;
  /** 좌측 사이드바 노출 여부 (권한 매트릭스/메뉴 관리에서는 항상 표시) */
  sidebarVisible?: boolean;
  resourceCode: string;
  requiredAction: string;
  /** EXACT: href 일치만, PREFIX: 하위 경로 포함 */
  matchMode?: string;
  /** cms_menu.supports_excel_export — true면 Action 제어에 다운로드(엑셀파일) 컬럼 표시 */
  supportsExcelExport?: boolean;
}>;

/** `cms_role_permission.action` 및 세션 `permissionKeys` 접미사와 동일 */
export type RbacAction =
  | 'READ'
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'EXPORT_EXCEL'
  | 'PUBLISH'
  | 'APPROVE';

export type RbacSessionResponse = Readonly<{
  menus: RbacMenuItemResponse[];
  permissionKeys: string[];
  /** 백엔드 ROLE_SUPER_ADMIN 여부 */
  superAdmin?: boolean;
}>;

export type RbacMatrixRoleResponse = Readonly<{
  id: string;
  name: string;
}>;

export type RbacMatrixAccessResponse = Readonly<{
  roleId: string;
  menuId: number;
  allowed: boolean;
}>;

export type RbacMatrixActionResponse = Readonly<{
  roleId: string;
  menuId: number;
  allowRead: boolean;
  allowCreate: boolean;
  allowUpdate: boolean;
  allowDelete: boolean;
  allowExport: boolean;
}>;

export type RbacMatrixResponse = Readonly<{
  roles: RbacMatrixRoleResponse[];
  menus: RbacMenuItemResponse[];
  access: RbacMatrixAccessResponse[];
  actions: RbacMatrixActionResponse[];
}>;
