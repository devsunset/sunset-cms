import type { NextRequest } from 'next/server';

import { proxyAuthorPostJson } from '@/shared/server/proxy-author-post-json';

/** Author API POST /api/admin/system/groups/reorder 프록시 — 그룹 정렬 순서 일괄 반영 */
export async function POST(req: NextRequest) {
  return proxyAuthorPostJson('api/admin/system/groups/reorder', req);
}
