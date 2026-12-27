import { type NextRequest, NextResponse } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

/** Author API GET /api/admin/notifications/unread-count 프록시 — 미확인 카운트 */
export async function GET(req: NextRequest) {
  try {
    return await proxyAuthorGet('/api/admin/notifications/unread-count', req);
  } catch (e) {
    const msg = e instanceof Error ? e.message : '서버 설정 오류';
    return NextResponse.json({ success: false, code: 'CONFIG', message: msg }, { status: 500 });
  }
}

