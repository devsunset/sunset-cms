import type { NextRequest } from 'next/server';

import { proxyAuthorDelete } from '@/shared/server/proxy-author-delete';
import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPatchJson } from '@/shared/server/proxy-author-patch-json';

type RouteCtx = Readonly<{ params: Promise<{ id: string }> }>;

export async function GET(req: NextRequest, ctx: RouteCtx) {
  const { id } = await ctx.params;
  return proxyAuthorGet(
    `api/admin/system/code/groups/${encodeURIComponent(id)}`,
    req,
  );
}

export async function PATCH(req: NextRequest, ctx: RouteCtx) {
  const { id } = await ctx.params;
  return proxyAuthorPatchJson(
    `api/admin/system/code/groups/${encodeURIComponent(id)}`,
    req,
  );
}

export async function DELETE(req: NextRequest, ctx: RouteCtx) {
  const { id } = await ctx.params;
  return proxyAuthorDelete(
    `api/admin/system/code/groups/${encodeURIComponent(id)}`,
    req,
  );
}
