import { type NextRequest } from 'next/server';

import { proxyAuthorPostJson } from '@/shared/server/proxy-author-post-json';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; versionNo: string }> },
) {
  const { id, versionNo } = await params;
  return proxyAuthorPostJson(
    `/api/admin/site/css-themes/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionNo)}/rollback`,
    req,
  );
}
