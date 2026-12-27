import { type NextRequest } from 'next/server';

import { proxyAuthorDelete } from '@/shared/server/proxy-author-delete';
import { proxyAuthorPutJson } from '@/shared/server/proxy-author-put-json';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return proxyAuthorPutJson(`/api/admin/site/posts/groups/${encodeURIComponent(id)}`, req);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return proxyAuthorDelete(`/api/admin/site/posts/groups/${encodeURIComponent(id)}`, req);
}
