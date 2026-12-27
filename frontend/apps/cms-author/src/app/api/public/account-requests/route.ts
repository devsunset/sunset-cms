import { NextRequest } from 'next/server';

import { proxyAuthorPostPublic } from '@/shared/server/proxy-author-post-public';

/** Author API `POST /api/public/account-requests` 프록시 (인증 없음) */
export async function POST(req: NextRequest) {
  return proxyAuthorPostPublic('api/public/account-requests', req);
}
