import { NextRequest } from 'next/server';

import { proxyAuthorPostJson } from '@/shared/server/proxy-author-post-json';

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return proxyAuthorPostJson(`api/admin/content/deploy/${encodeURIComponent(id)}/approve`, req);
}
