import type { NextRequest } from 'next/server';

import { proxyAuthorDelete } from '@/shared/server/proxy-author-delete';
import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPatchJson } from '@/shared/server/proxy-author-patch-json';

type RouteCtx = Readonly<{ params: Promise<{ id: string }> }>;

/** Author API GET/PATCH /api/admin/system/users/{id} */
export async function GET(req: NextRequest, ctx: RouteCtx) {
  const { id } = await ctx.params;
  return proxyAuthorGet(
    `api/admin/system/users/${encodeURIComponent(id)}`,
    req,
  );
}

export async function PATCH(req: NextRequest, ctx: RouteCtx) {
  const { id } = await ctx.params;
  return proxyAuthorPatchJson(
    `api/admin/system/users/${encodeURIComponent(id)}`,
    req,
  );
}

/** Author API DELETE /api/admin/system/users/{id} — 탈퇴 처리 */
export async function DELETE(req: NextRequest, ctx: RouteCtx) {
  const { id } = await ctx.params;
  return proxyAuthorDelete(
    `api/admin/system/users/${encodeURIComponent(id)}`,
    req,
  );
}
