import type { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPostJson } from '@/shared/server/proxy-author-post-json';

type RouteCtx = Readonly<{ params: Promise<{ id: string }> }>;

/** Author API GET /api/admin/system/groups/:id/members 프록시 — 소속 사용자 목록 */
export async function GET(req: NextRequest, ctx: RouteCtx) {
  const { id } = await ctx.params;
  return proxyAuthorGet(
    `api/admin/system/groups/${encodeURIComponent(id)}/members`,
    req,
  );
}

/** Author API POST /api/admin/system/groups/:id/members 프록시 — 구성원 일괄 추가 */
export async function POST(req: NextRequest, ctx: RouteCtx) {
  const { id } = await ctx.params;
  return proxyAuthorPostJson(
    `api/admin/system/groups/${encodeURIComponent(id)}/members`,
    req,
  );
}
