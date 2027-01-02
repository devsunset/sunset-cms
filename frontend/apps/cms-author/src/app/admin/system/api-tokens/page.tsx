import { ApiTokensPage } from '@/features/system/api-tokens/components/ApiTokensPage';
import { PermissionGate } from '@/features/system/rbac/components/PermissionGate';

/** 메뉴 숨김 기준(SYSTEM_API_TOKEN:READ)과 같은 권한이 있어야 URL 직접 접근도 열린다. */
export default function Page() {
  return (
    <PermissionGate resource="SYSTEM_API_TOKEN">
      <ApiTokensPage />
    </PermissionGate>
  );
}
