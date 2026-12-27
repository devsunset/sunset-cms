import { type NextRequest } from 'next/server';

import { proxyAuthorPatchJson } from '@/shared/server/proxy-author-patch-json';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return proxyAuthorPatchJson(`/api/admin/site/posts/${encodeURIComponent(id)}/view-count`, req);
}
