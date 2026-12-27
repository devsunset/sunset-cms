import { NextRequest } from 'next/server';

import { proxyAuthorPostJson } from '@/shared/server/proxy-author-post-json';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return proxyAuthorPostJson(`/api/assets/${id}/workflow/withdraw`, req);
}
