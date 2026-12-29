import { EditContentStudioPage } from '@/features/content/content/components/EditContentStudioPage';
import { PermissionGate } from '@/features/system/rbac/components/PermissionGate';

type PageProps = Readonly<{
  params: Promise<{ id: string }>;
}>;

/** 콘텐츠 목록 메뉴 기준(CONTENT:READ)과 같은 권한이 있어야 URL 직접 접근도 열린다. */
export default function Page({ params }: PageProps) {
  return (
    <PermissionGate resource="CONTENT">
      <EditContentStudioPage params={params} />
    </PermissionGate>
  );
}
