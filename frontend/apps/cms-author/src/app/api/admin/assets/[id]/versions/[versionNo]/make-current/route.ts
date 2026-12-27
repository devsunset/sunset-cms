import { NextRequest } from 'next/server';

import { proxyAuthorPostRaw } from '@/shared/server/proxy-author-post-raw';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; versionNo: string }> },
) {
  const { id, versionNo } = await params;
  return proxyAuthorPostRaw(`/api/assets/${id}/versions/${versionNo}/make-current`, req);
}

