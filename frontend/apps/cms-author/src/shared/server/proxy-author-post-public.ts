import { NextRequest, NextResponse } from 'next/server';

import { forwardedForHeader } from './client-ip';
import { isCrossOriginRequest } from './csrf-origin';

const CLIENT_UA_HEADER = 'X-Client-User-Agent';

function forwardBrowserUaFromRequest(req: NextRequest): Record<string, string> {
  const ua = req.headers.get('user-agent');
  return ua ? { [CLIENT_UA_HEADER]: ua } : {};
}

/**
 * 세션 없이 Author API로 POST(JSON) 전달 — 공개 엔드포인트 전용.
 */
export async function proxyAuthorPostPublic(apiPath: string, req: NextRequest) {
  if (isCrossOriginRequest(req)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const authorApi = process.env.AUTHOR_API_URL;
  if (!authorApi) {
    return NextResponse.json(
      {
        success: false,
        code: 'MISSING_CONFIG',
        message: 'AUTHOR_API_URL 환경변수가 설정되지 않았습니다.',
        data: null,
      },
      { status: 500 },
    );
  }

  const body = await req.text();
  const base = authorApi.replace(/\/$/, '');
  const normalized = apiPath.replace(/^\//, '');
  const { searchParams } = new URL(req.url);
  const qs = searchParams.toString();
  const querySuffix = qs.length > 0 ? `?${qs}` : '';
  const url = `${base}/${normalized}${querySuffix}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': req.headers.get('content-type') ?? 'application/json',
        ...forwardBrowserUaFromRequest(req),
        ...forwardedForHeader(req),
      },
      body,
    });
  } catch (e) {
    console.error('[proxyAuthorPostPublic] upstream fetch failed', { url, apiPath, error: e });
    return NextResponse.json(
      {
        success: false,
        code: 'UPSTREAM_UNAVAILABLE',
        message:
          'Author API에 연결할 수 없습니다. cms-api-author(예: 8081)와 Podman 인프라(Postgres/Redis 등)가 실행 중인지 확인하세요.',
        data: null,
      },
      { status: 503 },
    );
  }

  const headers = new Headers();
  for (const h of ['content-type']) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }

  return new NextResponse(res.body, { status: res.status, headers });
}
