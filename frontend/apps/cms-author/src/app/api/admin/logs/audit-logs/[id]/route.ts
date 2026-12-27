import type { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

type RouteCtx = Readonly<{ params: Promise<{ id: string }> }>;

/** Author API `GET /api/logs/audit-logs/{id}` (스냅샷 포함 단건) */
export async function GET(req: NextRequest, ctx: RouteCtx) {
  const { id } = await ctx.params;
  return proxyAuthorGet(`api/logs/audit-logs/${id}`, req);
}
