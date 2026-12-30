import type { RbacMenuItemResponse } from '@/features/system/rbac/types';

/** cms_menu.supports_excel_export — 메뉴 메타에서만 판별 */
export function menuSupportsExcelExport(menu: Pick<RbacMenuItemResponse, 'supportsExcelExport'>): boolean {
  return menu.supportsExcelExport === true;
}
