import { type NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

/** 배너 성과(노출·클릭·CTR) 집계 프록시. */
export async function GET(req: NextRequest) {
  return proxyAuthorGet('/api/admin/site/banners/stats', req);
}
