import { type NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

/** 메뉴 범위 대상 BFF: 테마 권한 전용 menu-targets를 그대로 중계한다. */
export async function GET(req: NextRequest) {
  return proxyAuthorGet('/api/admin/site/css-themes/menu-targets', req);
}
