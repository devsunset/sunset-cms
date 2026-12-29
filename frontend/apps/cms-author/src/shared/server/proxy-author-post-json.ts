import { NextRequest, NextResponse } from 'next/server';

import { getAuthorSessionCookie } from '@/shared/server/author-session-cookie';

import { isCrossOriginRequest } from './csrf-origin';

const CLIENT_UA_HEADER = 'X-Client-User-Agent';

function forwardBrowserUaFromRequest(req: NextRequest): Record<string, string> {
  const ua = req.headers.get('user-agent');
  return ua ? { [CLIENT_UA_HEADER]: ua } : {};
}

/** Author API로 POST 요청(JSON 응답 기대). */
export async function proxyAuthorPostJson(apiPath: string, req: NextRequest) {
  if (isCrossOriginRequest(req)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const authorApi = process.env.AUTHOR_API_URL;
  if (!authorApi) throw new Error('Missing AUTHOR_API_URL');
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.text();
  const base = authorApi.replace(/\/$/, '');
  const normalized = apiPath.replace(/^\//, '');
  const url = `${base}/${normalized}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': req.headers.get('content-type') ?? 'application/json',
        Cookie: authorSessionCookie,
        ...forwardBrowserUaFromRequest(req),
      },
      body: body.length > 0 ? body : '{}',
    });
  } catch (e) {
    console.error('[proxyAuthorPostJson] upstream fetch failed', { url, apiPath, error: e });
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

  const text = await res.text();
  let data: unknown = {};
  if (text.length > 0) {
    try {
      data = JSON.parse(text) as unknown;
    } catch (e) {
      console.error('[proxyAuthorPostJson] JSON parse failed', {
        url,
        apiPath,
        status: res.status,
        statusText: res.statusText,
        contentType: res.headers.get('content-type'),
        bodySample: text.slice(0, 400),
        error: e,
      });
      data = { raw: text };
    }
  }
  return NextResponse.json(data, { status: res.status });
}
