import type { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

type RouteCtx = Readonly<{ params: Promise<{ id: string }> }>;

/** Author API GET /api/admin/system/groups/:id/member-candidates 프록시 — 구성원 추가 후보 */
export async function GET(req: NextRequest, ctx: RouteCtx) {
  const { id } = await ctx.params;
  return proxyAuthorGet(
    `api/admin/system/groups/${encodeURIComponent(id)}/member-candidates`,
    req,
  );
}
