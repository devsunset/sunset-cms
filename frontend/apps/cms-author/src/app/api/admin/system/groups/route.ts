import type { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPostJson } from '@/shared/server/proxy-author-post-json';

/** Author API GET /api/admin/system/groups 프록시 — 그룹 목록 */
export async function GET(req: NextRequest) {
  return proxyAuthorGet('api/admin/system/groups', req);
}

/** Author API POST /api/admin/system/groups 프록시 — 그룹 등록 */
export async function POST(req: NextRequest) {
  return proxyAuthorPostJson('api/admin/system/groups', req);
}
