import { type NextRequest, NextResponse } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

export const dynamic = 'force-dynamic';

/** Author API GET /api/admin/dashboard/overview 프록시 */
export async function GET(req: NextRequest) {
  try {
    return await proxyAuthorGet('/api/admin/dashboard/overview', req);
  } catch (e) {
    const msg = e instanceof Error ? e.message : '서버 설정 오류';
    return NextResponse.json({ success: false, code: 'CONFIG', message: msg }, { status: 500 });
  }
}
