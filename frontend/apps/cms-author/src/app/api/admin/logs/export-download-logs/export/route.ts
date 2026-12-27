import { NextRequest } from 'next/server';

import { proxyAuthorPostRaw } from '@/shared/server/proxy-author-post-raw';

/** Author API `POST /api/admin/logs/export-download-logs/export` */
export async function POST(req: NextRequest) {
  return proxyAuthorPostRaw('api/admin/logs/export-download-logs/export', req);
}
