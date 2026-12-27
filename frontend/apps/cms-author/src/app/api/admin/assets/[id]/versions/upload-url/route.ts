import { NextRequest } from 'next/server';

import { proxyAuthorPostRaw } from '@/shared/server/proxy-author-post-raw';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return proxyAuthorPostRaw(`/api/assets/${id}/versions/upload-url`, req);
}

