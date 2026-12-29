import { ContentTypesListPage } from '@/features/content/types/components/ContentTypesListPage';
import { PermissionGate } from '@/features/system/rbac/components/PermissionGate';

/** 메뉴 숨김 기준(CONTENT_TEMPLATE:READ)과 같은 권한이 있어야 URL 직접 접근도 열린다. */
export default function Page() {
  return (
    <PermissionGate resource="CONTENT_TEMPLATE">
      <ContentTypesListPage />
    </PermissionGate>
  );
}
