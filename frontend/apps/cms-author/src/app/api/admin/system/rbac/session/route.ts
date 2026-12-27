import { type NextRequest, NextResponse } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

/** Author API GET /api/admin/system/rbac/session 프록시 — DB 기반 허용 메뉴·권한 키 */
export async function GET(req: NextRequest) {
  try {
    return await proxyAuthorGet('/api/admin/system/rbac/session', req);
  } catch (e) {
    const msg = e instanceof Error ? e.message : '서버 설정 오류';
    return NextResponse.json({ success: false, code: 'CONFIG', message: msg }, { status: 500 });
  }
}
