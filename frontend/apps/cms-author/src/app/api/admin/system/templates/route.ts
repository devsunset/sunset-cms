import { type NextRequest, NextResponse } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

/** Author API GET /api/admin/system/templates 프록시 — 템플릿 목록 */
export async function GET(req: NextRequest) {
  try {
    return await proxyAuthorGet('/api/admin/system/templates', req);
  } catch (e) {
    const msg = e instanceof Error ? e.message : '서버 설정 오류';
    return NextResponse.json({ success: false, code: 'CONFIG', message: msg }, { status: 500 });
  }
}

