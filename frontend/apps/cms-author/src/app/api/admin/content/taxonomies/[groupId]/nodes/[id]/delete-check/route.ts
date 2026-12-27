import { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ groupId: string; id: string }> },
) {
  const { groupId, id } = await params;
  return proxyAuthorGet(
    `api/admin/content/taxonomies/${encodeURIComponent(groupId)}/nodes/${encodeURIComponent(id)}/delete-check`,
    req,
  );
}

