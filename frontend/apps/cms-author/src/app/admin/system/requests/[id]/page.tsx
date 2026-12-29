import { PermissionGate } from '@/features/system/rbac/components/PermissionGate';
import { AccountRequestDetailPage } from '@/features/system/request/components/AccountRequestDetailPage';

type PageProps = Readonly<{
  params: Promise<{ id: string }>;
}>;

export default async function AccountRequestDetailRoute({ params }: PageProps) {
  const { id } = await params;
  const n = Number(id);
  if (!Number.isFinite(n) || n <= 0) {
    return (
      <div className="p-6">
        <p className="text-sm text-slate-600">잘못된 요청입니다.</p>
      </div>
    );
  }
  // 계정 신청 메뉴 기준(ACCOUNT_REQUEST:READ)과 같은 권한이 있어야 URL 직접 접근도 열린다.
  return (
    <PermissionGate resource="ACCOUNT_REQUEST">
      <AccountRequestDetailPage id={n} />
    </PermissionGate>
  );
}
