import { ContentTypesEditorPage } from '@/features/content/types/components/ContentTypesEditorPage';
import { PermissionGate } from '@/features/system/rbac/components/PermissionGate';

type PageProps = Readonly<{
  params: Promise<{ id: string }>;
}>;

export default async function AdminContentTypesEditPage({ params }: PageProps) {
  const { id } = await params;
  const num = Number(id);
  if (!Number.isFinite(num) || num <= 0) {
    return <p className="text-sm text-red-700">잘못된 유형 ID입니다.</p>;
  }
  // 콘텐츠 템플릿 메뉴 기준(CONTENT_TEMPLATE:READ)과 같은 권한이 있어야 URL 직접 접근도 열린다.
  return (
    <PermissionGate resource="CONTENT_TEMPLATE">
      <ContentTypesEditorPage contentTypeId={num} />
    </PermissionGate>
  );
}
