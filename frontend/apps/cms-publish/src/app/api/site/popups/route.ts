import { NextRequest, NextResponse } from 'next/server';

import { getPublishApiOrigin } from '@/shared/server/publish-api-origin';

export const dynamic = 'force-dynamic';

/** 팝업 공개 조회 BFF. 실패 시에도 화면이 깨지지 않게 빈 목록으로 응답한다. */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const channel = searchParams.get('channel') === 'MOBILE' ? 'MOBILE' : 'WEB';
  const path = searchParams.get('path') ?? '/';
  try {
    const res = await fetch(
      `${getPublishApiOrigin()}/api/site/popups?channel=${channel}&path=${encodeURIComponent(path)}`,
      { cache: 'no-store' },
    );
    if (!res.ok) {
      return NextResponse.json({ success: true, data: [] });
    }
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ success: true, data: [] });
  }
}
