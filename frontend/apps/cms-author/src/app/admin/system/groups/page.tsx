import { GroupsPage } from '@/features/system/groups/components/GroupsPage';
import { PermissionGate } from '@/features/system/rbac/components/PermissionGate';

/** 메뉴 숨김 기준(GROUP_COMPANY:READ)과 같은 권한이 있어야 URL 직접 접근도 열린다. */
export default function Page() {
  return (
    <PermissionGate resource="GROUP_COMPANY">
      <GroupsPage />
    </PermissionGate>
  );
}
