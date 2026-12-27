import { type NextRequest, NextResponse } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPostJson } from '@/shared/server/proxy-author-post-json';

export async function GET(req: NextRequest) {
  try {
    return await proxyAuthorGet('api/admin/site/cache/publish/status', req);
  } catch (e) {
    const msg = e instanceof Error ? e.message : '서버 설정 오류';
    return NextResponse.json({ success: false, code: 'CONFIG', message: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    return await proxyAuthorPostJson('api/admin/site/cache/publish/flush', req);
  } catch (e) {
    const msg = e instanceof Error ? e.message : '서버 설정 오류';
    return NextResponse.json({ success: false, code: 'CONFIG', message: msg }, { status: 500 });
  }
}

