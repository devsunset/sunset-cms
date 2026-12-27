import { NextRequest } from 'next/server';

import { proxyAuthorDelete } from '@/shared/server/proxy-author-delete';

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ groupId: string; id: string }> },
) {
  const { groupId, id } = await params;
  return proxyAuthorDelete(
    `api/admin/content/taxonomies/${encodeURIComponent(groupId)}/nodes/${encodeURIComponent(id)}`,
    req,
  );
}

