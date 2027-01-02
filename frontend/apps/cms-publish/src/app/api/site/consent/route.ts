import { NextRequest, NextResponse } from 'next/server';

import { getPublishApiOrigin } from '@/shared/server/publish-api-origin';

export const dynamic = 'force-dynamic';

/**
 * 동의 기록 BFF. 방문자 IP가 서버 기록에 닿도록 전달 헤더를 넘긴다
 * (백엔드는 해시만 저장한다).
 */
export async function POST(req: NextRequest) {
  const body = await req.text();
  try {
    const res = await fetch(`${getPublishApiOrigin()}/api/site/consent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': req.headers.get('user-agent') ?? '',
        'X-Forwarded-For':
          req.headers.get('x-forwarded-for') ??
          req.headers.get('x-real-ip') ??
          '',
      },
      body,
      cache: 'no-store',
    });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: {
        'Content-Type': res.headers.get('content-type') ?? 'application/json',
      },
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        code: 'UPSTREAM_UNAVAILABLE',
        message: '동의 기록 서버에 연결할 수 없습니다.',
        data: null,
      },
      { status: 503 },
    );
  }
}
