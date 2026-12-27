import { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; versionNo: string }> },
) {
  const { id, versionNo } = await params;
  return proxyAuthorGet(`/api/assets/${id}/versions/${versionNo}`, req);
}

