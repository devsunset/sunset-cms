import { NextRequest } from 'next/server';

import { proxyAuthorPostRaw } from '@/shared/server/proxy-author-post-raw';

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return proxyAuthorPostRaw(`api/admin/system/requests/${encodeURIComponent(id)}/approve`, req);
}
