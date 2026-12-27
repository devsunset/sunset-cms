import type { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

/** Author API GET /api/admin/system/users/meta/departments (최고 관리자) */
export async function GET(req: NextRequest) {
  return proxyAuthorGet('api/admin/system/users/meta/departments', req);
}

