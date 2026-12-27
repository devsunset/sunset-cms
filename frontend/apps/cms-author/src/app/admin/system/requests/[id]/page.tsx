import AccountRequestDetailPage from '@/features/system/request/components/AccountRequestDetailPage';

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
  return <AccountRequestDetailPage id={n} />;
}
