import type { NextRequest } from 'next/server';

import { proxyAuthorDelete } from '@/shared/server/proxy-author-delete';
import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPatchJson } from '@/shared/server/proxy-author-patch-json';

type RouteCtx = Readonly<{ params: Promise<{ id: string }> }>;

/** Author API GET /api/admin/system/groups/:id 프록시 — 그룹 단건 */
export async function GET(req: NextRequest, ctx: RouteCtx) {
  const { id } = await ctx.params;
  return proxyAuthorGet(
    `api/admin/system/groups/${encodeURIComponent(id)}`,
    req,
  );
}

/** Author API PATCH /api/admin/system/groups/:id 프록시 — 그룹 수정 */
export async function PATCH(req: NextRequest, ctx: RouteCtx) {
  const { id } = await ctx.params;
  return proxyAuthorPatchJson(
    `api/admin/system/groups/${encodeURIComponent(id)}`,
    req,
  );
}

/** Author API DELETE /api/admin/system/groups/:id 프록시 — 그룹 삭제 */
export async function DELETE(req: NextRequest, ctx: RouteCtx) {
  const { id } = await ctx.params;
  return proxyAuthorDelete(
    `api/admin/system/groups/${encodeURIComponent(id)}`,
    req,
  );
}
