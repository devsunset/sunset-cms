import { type NextRequest } from 'next/server';

import { proxyAuthorPostRaw } from '@/shared/server/proxy-author-post-raw';

export async function POST(req: NextRequest) {
  return proxyAuthorPostRaw('api/admin/system/code/groups/reorder', req);
}

