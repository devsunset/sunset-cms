import { NextRequest, NextResponse } from 'next/server';

import { forwardedForHeader } from '@/shared/server/client-ip';
import { getPublishApiOrigin } from '@/shared/server/publish-api-origin';

export const dynamic = 'force-dynamic';

type HitRequestBody = Readonly<{
  contentId?: number;
  referrer?: string | null;
  userAgent?: string | null;
}>;

const REFERRER_MAX_LEN = 2048;
const USER_AGENT_MAX_LEN = 1024;

function normalizeNullable(input: string | null | undefined, maxLen: number): string | null {
  if (input == null) {
    return null;
  }
  const t = input.trim();
  if (t.length === 0 || t.toLowerCase() === 'null') {
    return null;
  }
  return t.length <= maxLen ? t : t.slice(0, maxLen);
}

export async function POST(req: NextRequest) {
  let body: HitRequestBody;
  try {
    body = (await req.json()) as HitRequestBody;
  } catch {
    return NextResponse.json(
      { success: false, message: '요청 본문이 올바르지 않습니다.' },
      { status: 400 },
    );
  }

  const contentId = Number(body.contentId);
  if (!Number.isFinite(contentId) || contentId <= 0) {
    return NextResponse.json(
      { success: false, message: 'contentId 가 유효하지 않습니다.' },
      { status: 400 },
    );
  }

  try {
    const userAgent = normalizeNullable(
      body.userAgent ?? req.headers.get('user-agent'),
      USER_AGENT_MAX_LEN,
    );
    const referrer = normalizeNullable(body.referrer, REFERRER_MAX_LEN);
    const upstream = await fetch(`${getPublishApiOrigin()}/api/content/contents/hits`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', ...forwardedForHeader(req) },
      body: JSON.stringify({
        contentId,
        referrer,
        userAgent,
      }),
    });
    const data = await upstream.json();
    return NextResponse.json(data, { status: upstream.status });
  } catch (e) {
    const message =
      e instanceof Error ? e.message : '조회수 기록 서버에 연결할 수 없습니다.';
    const status = message.includes('PUBLISH_API_URL') ? 500 : 502;
    return NextResponse.json({ success: false, message }, { status });
  }
}
