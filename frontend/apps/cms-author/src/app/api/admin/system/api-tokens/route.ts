import { type NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPostJson } from '@/shared/server/proxy-author-post-json';

export async function GET(req: NextRequest) {
  return proxyAuthorGet('/api/admin/system/api-tokens', req);
}

export async function POST(req: NextRequest) {
  return proxyAuthorPostJson('/api/admin/system/api-tokens', req);
}
