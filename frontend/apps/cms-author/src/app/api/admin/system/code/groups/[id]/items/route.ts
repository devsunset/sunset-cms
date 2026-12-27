import type { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

type RouteCtx = Readonly<{ params: Promise<{ id: string }> }>;

export async function GET(req: NextRequest, ctx: RouteCtx) {
  const { id } = await ctx.params;
  return proxyAuthorGet(`api/admin/system/code/groups/${id}/items`, req);
}

