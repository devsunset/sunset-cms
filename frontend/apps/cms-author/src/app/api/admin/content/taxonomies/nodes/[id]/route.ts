import { NextRequest } from 'next/server';

import { proxyAuthorPutJson } from '@/shared/server/proxy-author-put-json';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return proxyAuthorPutJson(`api/admin/content/taxonomies/nodes/${encodeURIComponent(id)}`, req);
}

