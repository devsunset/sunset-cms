import { type NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

/** 게시물 범위 대상 BFF: 테마 권한 전용 content-target?slug=를 중계한다. */
export async function GET(req: NextRequest) {
  return proxyAuthorGet('/api/admin/site/css-themes/content-target', req);
}
