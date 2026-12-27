'use server';

import { NextRequest, NextResponse } from 'next/server';

import { getAuthorSessionCookie } from '@/shared/server/author-session-cookie';

const AUTHOR_API_URL = process.env.AUTHOR_API_URL;
if (!AUTHOR_API_URL) throw new Error('Missing AUTHOR_API_URL');

const CLIENT_UA_HEADER = 'X-Client-User-Agent';

function forwardBrowserUaFromRequest(req: NextRequest | null): Record<string, string> {
  if (!req) return {};
  const ua = req.headers.get('user-agent');
  return ua ? { [CLIENT_UA_HEADER]: ua } : {};
}

function errorResponse<T>(
  message: string,
  code = 'CLIENT_ERROR',
): { success: false; code: string; message: string; data: T | null; timestamp: string } {
  return {
    success: false,
    code,
    message,
    data: null,
    timestamp: new Date().toISOString(),
  };
}

async function parseRouteJson(res: Response, context: string): Promise<unknown> {
  const text = await res.text();
  if (text.length === 0) {
    console.error(`[${context}] Empty response body`, {
      status: res.status,
      statusText: res.statusText,
      contentType: res.headers.get('content-type'),
    });
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch (e) {
    console.error(`[${context}] JSON parse failed`, {
      status: res.status,
      statusText: res.statusText,
      contentType: res.headers.get('content-type'),
      bodySample: text.slice(0, 400),
      error: e,
    });
    return null;
  }
}

function toErrorPayload(data: unknown, status: number) {
  return {
    success: false,
    code: (data as { code?: string } | null)?.code ?? 'ERROR',
    message:
      (data as { message?: string } | null)?.message ??
      (data == null ? `응답 본문이 비어있습니다. (status=${status})` : `요청 실패 (${status})`),
    data: (data as { data?: unknown } | null)?.data ?? null,
  };
}

export async function getSiteNodeTree(req: NextRequest) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const res = await fetch(`${AUTHOR_API_URL}/api/content/site-nodes/tree`, {
      headers: {
        Cookie: authorSessionCookie,
        ...forwardBrowserUaFromRequest(req),
      },
    });
    const data = await parseRouteJson(res, 'site-node.getSiteNodeTree');
    if (!res.ok) {
      return NextResponse.json(
        toErrorPayload(data, res.status),
        { status: res.status },
      );
    }
    if (data == null) {
      return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
    }
    return NextResponse.json(data, { status: res.status });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '서버에 연결할 수 없습니다.';
    return NextResponse.json(errorResponse(msg, 'NETWORK_ERROR'), { status: 502 });
  }
}

export async function postSiteNode(req: NextRequest) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = await req.json();
  const res = await fetch(`${AUTHOR_API_URL}/api/content/site-nodes`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(req),
    },
    body: JSON.stringify(body),
  });
  const data = await parseRouteJson(res, 'site-node.postSiteNode');
  if (!res.ok) {
    return NextResponse.json(
      toErrorPayload(data, res.status),
      { status: res.status },
    );
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}

export async function putSiteNode(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await params;
  const body = await req.json();
  const res = await fetch(`${AUTHOR_API_URL}/api/content/site-nodes/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(req),
    },
    body: JSON.stringify(body),
  });
  const data = await parseRouteJson(res, 'site-node.putSiteNode');
  if (!res.ok) {
    return NextResponse.json(
      toErrorPayload(data, res.status),
      { status: res.status },
    );
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}

export async function deleteSiteNode(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await params;
  const res = await fetch(`${AUTHOR_API_URL}/api/content/site-nodes/${id}`, {
    method: 'DELETE',
    headers: {
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(req),
    },
  });
  const data = await parseRouteJson(res, 'site-node.deleteSiteNode');
  if (!res.ok) {
    return NextResponse.json(
      toErrorPayload(data, res.status),
      { status: res.status },
    );
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}

export async function getSiteNodeDeleteCheck(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await params;
  const res = await fetch(`${AUTHOR_API_URL}/api/content/site-nodes/${id}/delete-check`, {
    method: 'GET',
    headers: {
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(req),
    },
  });
  const data = await parseRouteJson(res, 'site-node.getSiteNodeDeleteCheck');
  if (!res.ok) {
    return NextResponse.json(
      toErrorPayload(data, res.status),
      { status: res.status },
    );
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}
