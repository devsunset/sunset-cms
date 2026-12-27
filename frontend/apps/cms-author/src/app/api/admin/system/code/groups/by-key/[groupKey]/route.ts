import type { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

type RouteCtx = Readonly<{ params: Promise<{ groupKey: string }> }>;

export async function GET(req: NextRequest, ctx: RouteCtx) {
  const { groupKey } = await ctx.params;
  return proxyAuthorGet(`api/admin/system/code/groups/by-key/${groupKey}`, req);
}

