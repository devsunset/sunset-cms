import { NextRequest } from 'next/server';

import { proxyAuthorRedirect } from '@/shared/server/proxy-author-redirect';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return proxyAuthorRedirect(`/api/assets/${id}/original`, req);
}
