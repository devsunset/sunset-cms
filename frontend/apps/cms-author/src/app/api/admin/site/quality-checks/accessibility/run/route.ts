import { type NextRequest } from 'next/server';

import { proxyAuthorPostJson } from '@/shared/server/proxy-author-post-json';

export async function POST(req: NextRequest) {
  return proxyAuthorPostJson(
    '/api/admin/site/quality-checks/accessibility/run',
    req,
  );
}
