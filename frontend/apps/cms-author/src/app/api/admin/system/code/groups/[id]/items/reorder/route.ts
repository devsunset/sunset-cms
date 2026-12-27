import type { NextRequest } from 'next/server';

import { proxyAuthorPostRaw } from '@/shared/server/proxy-author-post-raw';

type RouteCtx = Readonly<{ params: Promise<{ id: string }> }>;

export async function POST(req: NextRequest, ctx: RouteCtx) {
  const { id } = await ctx.params;
  return proxyAuthorPostRaw(`api/admin/system/code/groups/${id}/items/reorder`, req);
}

