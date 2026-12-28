import type { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPutJson } from '@/shared/server/proxy-author-put-json';

type RouteCtx = Readonly<{ params: Promise<{ id: string }> }>;

/** Author API GET /api/admin/system/groups/:id/permissions 프록시 — 그룹 추가 권한·카탈로그 */
export async function GET(req: NextRequest, ctx: RouteCtx) {
  const { id } = await ctx.params;
  return proxyAuthorGet(
    `api/admin/system/groups/${encodeURIComponent(id)}/permissions`,
    req,
  );
}

/** Author API PUT /api/admin/system/groups/:id/permissions 프록시 — 그룹 추가 권한 전체 교체 */
export async function PUT(req: NextRequest, ctx: RouteCtx) {
  const { id } = await ctx.params;
  return proxyAuthorPutJson(
    `api/admin/system/groups/${encodeURIComponent(id)}/permissions`,
    req,
  );
}
