import { NextRequest } from 'next/server';

import { proxyAuthorPostRaw } from '@/shared/server/proxy-author-post-raw';

/** Author API `POST /api/logs/audit-logs/export` */
export async function POST(req: NextRequest) {
  return proxyAuthorPostRaw('api/logs/audit-logs/export', req);
}
