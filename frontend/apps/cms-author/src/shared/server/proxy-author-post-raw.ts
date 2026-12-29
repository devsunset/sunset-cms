import { NextRequest, NextResponse } from 'next/server';

import { getAuthorSessionCookie } from '@/shared/server/author-session-cookie';

import { isCrossOriginRequest } from './csrf-origin';

const CLIENT_UA_HEADER = 'X-Client-User-Agent';

function forwardBrowserUaFromRequest(req: NextRequest): Record<string, string> {
  const ua = req.headers.get('user-agent');
  return ua ? { [CLIENT_UA_HEADER]: ua } : {};
}

/**
 * Author API로 POST 요청을 프록시하고, 응답 바디·상태·주요 헤더를 그대로 전달한다.
 * 파일 다운로드(Content-Disposition) 및 JSON 오류 응답 모두에 사용한다.
 */
export async function proxyAuthorPostRaw(apiPath: string, req: NextRequest) {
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
        Cookie: authorSessionCookie,
        ...forwardBrowserUaFromRequest(req),
      },
      body,
    });
  } catch {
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
  for (const h of ['content-type', 'content-disposition']) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }

  return new NextResponse(res.body, { status: res.status, headers });
}
