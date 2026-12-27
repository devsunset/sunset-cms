import { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

export async function GET(req: NextRequest, { params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  return proxyAuthorGet(`api/admin/content/taxonomies/${encodeURIComponent(groupId)}/nodes/code-availability`, req);
}
