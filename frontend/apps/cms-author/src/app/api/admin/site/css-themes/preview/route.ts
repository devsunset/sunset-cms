import { type NextRequest } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

/** 적용 테마 미리보기 BFF: 게시물 > 메뉴 > 메인 > 전체 해석 결과를 중계한다. */
export async function GET(req: NextRequest) {
  return proxyAuthorGet('/api/admin/site/css-themes/preview', req);
}
