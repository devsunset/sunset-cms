import { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

/** Author API `GET /api/logs/audit-logs` */
export async function GET(req: NextRequest) {
  return proxyAuthorGet('api/logs/audit-logs', req);
}
