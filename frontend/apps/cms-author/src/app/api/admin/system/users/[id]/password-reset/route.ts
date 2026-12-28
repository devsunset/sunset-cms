import type { NextRequest } from 'next/server';

import { proxyAuthorPostRaw } from '@/shared/server/proxy-author-post-raw';

type RouteCtx = Readonly<{ params: Promise<{ id: string }> }>;

/** Author API POST /api/admin/system/users/{id}/password-reset (USER_ADMIN:UPDATE) */
export async function POST(req: NextRequest, ctx: RouteCtx) {
  const { id } = await ctx.params;
  return proxyAuthorPostRaw(`api/admin/system/users/${encodeURIComponent(id)}/password-reset`, req);
}
