/** 시스템(슈퍼관리) 영역: 헤더 한 줄·우측 액션 슬롯 */
export function isSystemAdminPath(pathname: string): boolean {
  return (
    pathname.startsWith('/admin/system/users') ||
    pathname.startsWith('/admin/system/rbac') ||
    pathname.startsWith('/admin/system') ||
    pathname.startsWith('/admin/logs') ||
    pathname.startsWith('/admin/logs/audit-logs') ||
    pathname.startsWith('/admin/logs/export-download-logs') ||
    pathname.startsWith('/admin/system/requests')
  );
}
