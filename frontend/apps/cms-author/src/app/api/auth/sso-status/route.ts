import { type NextRequest } from 'next/server';

import { proxyAuthorGetPublic } from '@/shared/server/proxy-author-get-public';

export async function GET(req: NextRequest) {
  return proxyAuthorGetPublic('/api/auth/sso/status', req);
}
