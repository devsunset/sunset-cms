import { type NextRequest } from 'next/server';

import { proxyAuthorPostPublic } from '@/shared/server/proxy-author-post-public';

export async function POST(req: NextRequest) {
  return proxyAuthorPostPublic('/api/public/api-token-requests', req);
}
