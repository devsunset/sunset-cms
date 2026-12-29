import type { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPutJson } from '@/shared/server/proxy-author-put-json';

/** Author API GET/PUT /api/admin/system/users/me/preferences (본인 개인 설정: 스킨) */
export async function GET(req: NextRequest) {
  return proxyAuthorGet('api/admin/system/users/me/preferences', req);
}

export async function PUT(req: NextRequest) {
  return proxyAuthorPutJson('api/admin/system/users/me/preferences', req);
}
