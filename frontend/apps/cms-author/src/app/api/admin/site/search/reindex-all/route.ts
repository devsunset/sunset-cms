import { type NextRequest, NextResponse } from 'next/server';

import { proxyAuthorPostJson } from '@/shared/server/proxy-author-post-json';

export async function POST(req: NextRequest) {
  try {
    return await proxyAuthorPostJson('api/admin/site/search/reindex-all', req);
  } catch (e) {
    const msg = e instanceof Error ? e.message : '서버 설정 오류';
    return NextResponse.json({ success: false, code: 'CONFIG', message: msg }, { status: 500 });
  }
}

