import { ContentTrashPage } from '@/features/content/content/components/ContentTrashPage';
import { PermissionGate } from '@/features/system/rbac/components/PermissionGate';

/** 휴지통 API 기준(CONTENT:DELETE)과 같은 권한이 있어야 URL 직접 접근도 열린다. */
export default function Page() {
  return (
    <PermissionGate resource="CONTENT" action="DELETE">
      <ContentTrashPage />
    </PermissionGate>
  );
}
