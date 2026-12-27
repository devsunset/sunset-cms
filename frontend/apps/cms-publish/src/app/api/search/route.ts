import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function getPublishApiOrigin() {
  const url = process.env.PUBLISH_API_URL;
  if (!url) throw new Error('설정 오류: PUBLISH_API_URL 없음');
  return url.replace(/\/$/, '');
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get('q') ?? '';
    const page = searchParams.get('page') ?? '0';
    const size = searchParams.get('size') ?? '20';

    const res = await fetch(
      `${getPublishApiOrigin()}/api/search?q=${encodeURIComponent(q)}&page=${page}&size=${size}`,
      { cache: 'no-store' },
    );
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (e) {
    const message =
      e instanceof Error ? e.message : '검색 서버에 연결할 수 없습니다.';
    const status = message.includes('PUBLISH_API_URL') ? 500 : 502;
    return NextResponse.json({ success: false, message }, { status });
  }
}
