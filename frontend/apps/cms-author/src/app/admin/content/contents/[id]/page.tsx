import { redirect } from 'next/navigation';

type PageProps = Readonly<{
  params: Promise<{ id: string }>;
}>;

/** 콘텐츠 ID 기본 경로는 CMS Studio로 리다이렉트 (`/admin/content/contents/studio/[id]`) */
export default async function ContentEditRedirectToStudio({ params }: PageProps) {
  const { id } = await params;
  redirect(`/admin/content/contents/studio/${encodeURIComponent(id)}`);
}
