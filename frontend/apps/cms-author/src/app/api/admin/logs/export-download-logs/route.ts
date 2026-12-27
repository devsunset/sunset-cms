import { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

/** Author API `GET /api/admin/logs/export-download-logs` */
export async function GET(req: NextRequest) {
  return proxyAuthorGet('api/admin/logs/export-download-logs', req);
}
