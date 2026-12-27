import { NextRequest } from 'next/server';

import { proxyAuthorPatchJson } from '@/shared/server/proxy-author-patch-json';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  return proxyAuthorPatchJson(`api/admin/content/taxonomies/${encodeURIComponent(groupId)}/move`, req);
}

