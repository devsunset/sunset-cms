import { type NextRequest, NextResponse } from 'next/server';

import { proxyAuthorGet } from '@/shared/server/proxy-author-get';
import { proxyAuthorPatchJson } from '@/shared/server/proxy-author-patch-json';

export async function GET(req: NextRequest) {
  try {
    return await proxyAuthorGet('api/admin/site/seo-geo-settings', req);
  } catch (e) {
    const msg = e instanceof Error ? e.message : '서버 설정 오류';
    return NextResponse.json({ success: false, code: 'CONFIG', message: msg }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    return await proxyAuthorPatchJson('api/admin/site/seo-geo-settings', req);
  } catch (e) {
    const msg = e instanceof Error ? e.message : '서버 설정 오류';
    return NextResponse.json({ success: false, code: 'CONFIG', message: msg }, { status: 500 });
  }
}

