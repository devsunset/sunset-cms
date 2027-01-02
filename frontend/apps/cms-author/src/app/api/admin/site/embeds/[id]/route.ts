import { type NextRequest } from 'next/server';

import { proxyAuthorDelete } from '@/shared/server/proxy-author-delete';
import { proxyAuthorPutJson } from '@/shared/server/proxy-author-put-json';

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAuthorPutJson(`/api/admin/site/embeds/${id}`, req);
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAuthorDelete(`/api/admin/site/embeds/${id}`, req);
}
