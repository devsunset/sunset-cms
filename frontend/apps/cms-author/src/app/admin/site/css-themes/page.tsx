import { CssThemesManagementPage } from '@/features/site/css-themes/components/CssThemesManagementPage';
import { PermissionGate } from '@/features/system/rbac/components/PermissionGate';

/** 메뉴 숨김 기준(SITE_CSS_THEME:READ)과 같은 권한이 있어야 URL 직접 접근도 열린다. */
export default function Page() {
  return (
    <PermissionGate resource="SITE_CSS_THEME">
      <CssThemesManagementPage />
    </PermissionGate>
  );
}
