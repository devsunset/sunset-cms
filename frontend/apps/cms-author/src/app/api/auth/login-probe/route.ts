import { NextResponse } from 'next/server';

import { forwardedForHeader } from '@/shared/server/client-ip';
import { isCrossOriginRequest } from '@/shared/server/csrf-origin';

const AUTHOR_API_URL = process.env.AUTHOR_API_URL;

type ProbeBody = Readonly<{
  userId?: unknown;
  password?: unknown;
}>;

export async function POST(req: Request) {
  if (isCrossOriginRequest(req)) {
    return NextResponse.json({ ok: false, code: 'FORBIDDEN' }, { status: 403 });
  }
  if (!AUTHOR_API_URL) {
    return NextResponse.json({ ok: false, code: 'MISSING_AUTHOR_API_URL' }, { status: 500 });
  }

  let body: ProbeBody;
  try {
    body = (await req.json()) as ProbeBody;
  } catch {
    return NextResponse.json({ ok: false, code: 'INVALID_JSON' }, { status: 400 });
  }

  const userId = typeof body.userId === 'string' ? body.userId : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!userId || !password) {
    return NextResponse.json({ ok: false, code: 'INVALID_INPUT' }, { status: 400 });
  }

  const origin = AUTHOR_API_URL.replace(/\/$/, '');
  const upstream = await fetch(`${origin}/api/auth/login/probe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...forwardedForHeader(req) },
    // probe 용도: 세션 생성 없이 충돌 여부만 점검한다.
    body: JSON.stringify({ userId, password, force: false }),
  });

  // upstream 응답은 ApiResponse envelope이며, 여기서는 code만 전달해 분기에 사용한다.
  const text = await upstream.text();
  return new NextResponse(text, {
    status: upstream.status,
    headers: { 'Content-Type': upstream.headers.get('content-type') ?? 'application/json' },
  });
}

