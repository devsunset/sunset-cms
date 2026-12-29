import { ContentTypesEditorPage } from '@/features/content/types/components/ContentTypesEditorPage';
import { PermissionGate } from '@/features/system/rbac/components/PermissionGate';

/** 콘텐츠 템플릿 메뉴 기준(CONTENT_TEMPLATE:CREATE)과 같은 권한이 있어야 URL 직접 접근도 열린다. */
export default function NewContentTypesPage() {
  return (
    <PermissionGate resource="CONTENT_TEMPLATE" action="CREATE">
      <ContentTypesEditorPage />
    </PermissionGate>
  );
}
