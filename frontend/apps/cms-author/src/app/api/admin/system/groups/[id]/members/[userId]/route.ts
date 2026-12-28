import type { NextRequest } from 'next/server';

import { proxyAuthorDelete } from '@/shared/server/proxy-author-delete';
import { proxyAuthorPatchJson } from '@/shared/server/proxy-author-patch-json';

type RouteCtx = Readonly<{ params: Promise<{ id: string; userId: string }> }>;

/** Author API DELETE /api/admin/system/groups/:id/members/:userId 프록시 — 구성원 제거 */
export async function DELETE(req: NextRequest, ctx: RouteCtx) {
  const { id, userId } = await ctx.params;
  return proxyAuthorDelete(
    `api/admin/system/groups/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`,
    req,
  );
}

/** Author API PATCH /api/admin/system/groups/:id/members/:userId 프록시 — 기본 그룹 지정 */
export async function PATCH(req: NextRequest, ctx: RouteCtx) {
  const { id, userId } = await ctx.params;
  return proxyAuthorPatchJson(
    `api/admin/system/groups/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`,
    req,
  );
}
