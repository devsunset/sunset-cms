import ContentTypesEditorPage from '@/features/content/types/components/ContentTypesEditorPage';

type PageProps = Readonly<{
  params: Promise<{ id: string }>;
}>;

export default async function AdminContentTypesEditPage({ params }: PageProps) {
  const { id } = await params;
  const num = Number(id);
  if (!Number.isFinite(num) || num <= 0) {
    return <p className="text-sm text-red-700">잘못된 유형 ID입니다.</p>;
  }
  return <ContentTypesEditorPage contentTypeId={num} />;
}
