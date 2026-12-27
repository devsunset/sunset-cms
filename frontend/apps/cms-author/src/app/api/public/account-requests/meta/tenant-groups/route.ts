import { NextRequest } from 'next/server';

import { proxyAuthorGetPublic } from '@/shared/server/proxy-author-get-public';

/** Author API `GET /api/public/account-requests/meta/tenant-groups` 프록시 (인증 없음) */
export async function GET(req: NextRequest) {
  return proxyAuthorGetPublic('api/public/account-requests/meta/tenant-groups', req);
}
