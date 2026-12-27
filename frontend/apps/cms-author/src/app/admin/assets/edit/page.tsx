import { redirect } from 'next/navigation';

/** 자산 업로드 진입 라우트 — 목록(`/admin/assets/list`)으로 이동하며 `upload=1`로 업로드 패널을 연다. */
type AssetEditPageProps = Readonly<{
  searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}>;

export default async function AssetEditPage({ searchParams }: AssetEditPageProps) {
  const sp = await searchParams;
  const next = new URLSearchParams();
  const raw = sp.groupCode;
  const gc = Array.isArray(raw) ? raw[0] : raw;
  if (gc != null && gc.trim().length > 0) {
    next.set('groupCode', gc.trim());
  }
  next.set('upload', '1');
  redirect(`/admin/assets/list?${next.toString()}`);
}
