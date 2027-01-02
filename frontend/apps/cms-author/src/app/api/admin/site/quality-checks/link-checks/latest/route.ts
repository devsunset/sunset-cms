import { type NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

export async function GET(req: NextRequest) {
  return proxyAuthorGet(
    '/api/admin/site/quality-checks/link-checks/latest',
    req,
  );
}
