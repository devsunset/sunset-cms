import { NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPostRaw } from '@/shared/server/proxy-author-post-raw';

export async function GET(req: NextRequest) {
  return proxyAuthorGet('api/admin/content/taxonomies/groups', req);
}

export async function POST(req: NextRequest) {
  return proxyAuthorPostRaw('api/admin/content/taxonomies/groups', req);
}

