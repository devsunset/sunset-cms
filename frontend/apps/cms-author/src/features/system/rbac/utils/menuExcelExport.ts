import type { RbacMenuItemDto } from '@/features/system/rbac/types';

/** cms_menu.supports_excel_export — 메뉴 메타에서만 판별 */
export function menuSupportsExcelExport(menu: Pick<RbacMenuItemDto, 'supportsExcelExport'>): boolean {
  return menu.supportsExcelExport === true;
}
