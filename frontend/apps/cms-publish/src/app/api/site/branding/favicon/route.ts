import { NextResponse } from 'next/server';

import { getPublishApiOrigin } from '@/shared/server/publish-api-origin';

export const dynamic = 'force-dynamic';

/** 브랜딩 favicon 파일 BFF 프록시. */
export async function GET() {
  try {
    const res = await fetch(
      `${getPublishApiOrigin()}/api/site/branding/favicon`,
      { cache: 'no-store' },
    );
    const headers = new Headers();
    for (const name of [
      'content-type',
      'content-disposition',
      'x-content-type-options',
      'content-security-policy',
      'cache-control',
    ]) {
      const value = res.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new NextResponse(res.body, { status: res.status, headers });
  } catch {
    return NextResponse.json(
      { success: false, code: 'UPSTREAM_UNAVAILABLE', data: null },
      { status: 503 },
    );
  }
}
