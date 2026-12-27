import type { NextRequest } from 'next/server';

import { proxyAuthorPostRaw } from '@/shared/server/proxy-author-post-raw';

/** Author API `POST /api/auth/change-password` 프록시(세션 쿠키 전달). */
export async function POST(req: NextRequest) {
  return proxyAuthorPostRaw('api/auth/change-password', req);
}
