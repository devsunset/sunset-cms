import { type NextRequest } from 'next/server';

import { proxyAuthorDelete } from '@/shared/server/proxy-author-delete';
import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPutJson } from '@/shared/server/proxy-author-put-json';

/** CSS 테마 할당 BFF: 백엔드 assignments API(조회·설정·해제)를 그대로 중계한다. */
export async function GET(req: NextRequest) {
  return proxyAuthorGet('/api/admin/site/css-themes/assignments', req);
}

export async function PUT(req: NextRequest) {
  return proxyAuthorPutJson('/api/admin/site/css-themes/assignments', req);
}

export async function DELETE(req: NextRequest) {
  return proxyAuthorDelete('/api/admin/site/css-themes/assignments', req);
}
