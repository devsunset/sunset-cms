import { IdentitySettingsPage } from '@/features/system/identity/components/IdentitySettingsPage';
import { PermissionGate } from '@/features/system/rbac/components/PermissionGate';

/** 메뉴 숨김 기준(SYSTEM_IDENTITY:READ)과 같은 권한이 있어야 URL 직접 접근도 열린다. */
export default function Page() {
  return (
    <PermissionGate resource="SYSTEM_IDENTITY">
      <IdentitySettingsPage />
    </PermissionGate>
  );
}
