import { type NextRequest } from 'next/server';

import { proxyAuthorPatchJson } from '@/shared/server/proxy-author-patch-json';

/** Author API PATCH /api/admin/system/rbac/menus/reorder 프록시 */
export async function PATCH(req: NextRequest) {
  return proxyAuthorPatchJson('api/admin/system/rbac/menus/reorder', req);
}
