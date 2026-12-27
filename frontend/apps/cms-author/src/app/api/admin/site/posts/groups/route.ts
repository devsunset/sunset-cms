import { type NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPostJson } from '@/shared/server/proxy-author-post-json';

export async function GET(req: NextRequest) {
  return proxyAuthorGet('/api/admin/site/posts/groups', req);
}

export async function POST(req: NextRequest) {
  return proxyAuthorPostJson('/api/admin/site/posts/groups', req);
}
