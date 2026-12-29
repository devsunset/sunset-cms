import { PermissionGate } from '@/features/system/rbac/components/PermissionGate';
import { AccountRequestsPage } from '@/features/system/request/components/AccountRequestsPage';

/** 메뉴 숨김 기준(ACCOUNT_REQUEST:READ)과 같은 권한이 있어야 URL 직접 접근도 열린다. */
export default function Page() {
  return (
    <PermissionGate resource="ACCOUNT_REQUEST">
      <AccountRequestsPage />
    </PermissionGate>
  );
}
