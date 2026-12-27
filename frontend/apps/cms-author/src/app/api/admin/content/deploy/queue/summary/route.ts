import { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

export async function GET(req: NextRequest) {
  return proxyAuthorGet('api/admin/content/deploy/queue/summary', req);
}
