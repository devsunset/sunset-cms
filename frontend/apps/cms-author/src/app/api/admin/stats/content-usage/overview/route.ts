import { type NextRequest, NextResponse } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    return await proxyAuthorGet('/api/admin/stats/content-usage/overview', req);
  } catch (error) {
    const message = error instanceof Error ? error.message : '서버 설정 오류';
    return NextResponse.json({ success: false, code: 'CONFIG', message }, { status: 500 });
  }
}
