import { NextRequest } from 'next/server';

import { proxyAuthorRedirect } from '@/shared/server/proxy-author-redirect';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; variant: string }> },
) {
  const { id, variant } = await params;
  return proxyAuthorRedirect(`/api/assets/${id}/renditions/${variant}`, req);
}
