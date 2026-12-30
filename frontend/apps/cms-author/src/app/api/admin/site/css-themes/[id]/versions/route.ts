import { type NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return proxyAuthorGet(
    `/api/admin/site/css-themes/${encodeURIComponent(id)}/versions`,
    req,
  );
}
