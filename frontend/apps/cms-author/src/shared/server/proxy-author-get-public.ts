import { NextRequest, NextResponse } from 'next/server';

const CLIENT_UA_HEADER = 'X-Client-User-Agent';

function forwardBrowserUaFromRequest(req: NextRequest): Record<string, string> {
  const ua = req.headers.get('user-agent');
  return ua ? { [CLIENT_UA_HEADER]: ua } : {};
}

/** 세션 없이 Author API로 GET — 공개 엔드포인트 전용. */
export async function proxyAuthorGetPublic(apiPath: string, req: NextRequest) {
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

  const { searchParams } = new URL(req.url);
  const qs = searchParams.toString();
  const base = authorApi.replace(/\/$/, '');
  const normalized = apiPath.replace(/^\//, '');
  const querySuffix = qs.length > 0 ? `?${qs}` : '';
  const url = `${base}/${normalized}${querySuffix}`;

  let res: Response;
  try {
    res = await fetch(url, {
      headers: {
        ...forwardBrowserUaFromRequest(req),
      },
    });
  } catch (e) {
    console.error('[proxyAuthorGetPublic] upstream fetch failed', { url, apiPath, error: e });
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
  let data: unknown = null;
  if (text.length > 0) {
    try {
      data = JSON.parse(text) as unknown;
    } catch (e) {
      console.error('[proxyAuthorGetPublic] JSON parse failed', {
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

  if (!res.ok) {
    const code = (data as { code?: string } | null)?.code ?? 'UPSTREAM_ERROR';
    const message =
      (data as { message?: string } | null)?.message ??
      (text.length > 0 ? text : null) ??
      `요청 실패 (${res.status})`;
    const errData = (data as { data?: unknown } | null)?.data ?? null;

    return NextResponse.json({ success: false, code, message, data: errData }, { status: res.status });
  }

  if (data == null) {
    return NextResponse.json(
      { success: true, code: 'SUCCESS', message: '요청이 성공했습니다.', data: null },
      { status: res.status },
    );
  }

  return NextResponse.json(data, { status: res.status });
}
