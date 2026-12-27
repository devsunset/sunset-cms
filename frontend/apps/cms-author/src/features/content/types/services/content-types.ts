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
      bodySample: text.slice(0, 400),
      error: e,
    });
    return null;
  }
}

export async function getContentTypes(req: NextRequest) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const url = new URL(req.url);
  const forwardParams = new URLSearchParams();
  forwardParams.set('activeOnly', url.searchParams.get('activeOnly') === 'true' ? 'true' : 'false');
  const q = url.searchParams.get('q');
  if (q != null && q.trim().length > 0) {
    forwardParams.set('q', q);
  }
  const status = url.searchParams.get('status');
  if (status != null && status.trim().length > 0) {
    forwardParams.set('status', status);
  }
  const sort = url.searchParams.get('sort');
  if (sort != null && sort.trim().length > 0) {
    forwardParams.set('sort', sort);
  }

  const res = await fetch(`${AUTHOR_API_URL}/api/content/types?${forwardParams.toString()}`, {
    method: 'GET',
    headers: {
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(req),
    },
  });
  const data = await parseRouteJson(res, 'content-types.getContentTypes');
  if (!res.ok) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: res.status });
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}

export async function getContentTypesById(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await params;
  const res = await fetch(`${AUTHOR_API_URL}/api/content/types/${id}`, {
    method: 'GET',
    headers: {
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(req),
    },
  });
  const data = await parseRouteJson(res, 'content-types.getContentTypesById');
  if (!res.ok) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: res.status });
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}

export async function postContentTypes(req: NextRequest) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = await req.json();
  const res = await fetch(`${AUTHOR_API_URL}/api/content/types`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(req),
    },
    body: JSON.stringify(body),
  });
  const data = await parseRouteJson(res, 'content-types.postContentTypes');
  if (!res.ok) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: res.status });
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}

export async function putContentTypesById(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await params;
  const body = await req.json();
  const res = await fetch(`${AUTHOR_API_URL}/api/content/types/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(req),
    },
    body: JSON.stringify(body),
  });
  const data = await parseRouteJson(res, 'content-types.putContentTypesById');
  if (!res.ok) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: res.status });
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}

export async function deleteContentTypesById(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await params;
  const res = await fetch(`${AUTHOR_API_URL}/api/content/types/${id}`, {
    method: 'DELETE',
    headers: {
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(req),
    },
  });
  const data = await parseRouteJson(res, 'content-types.deleteContentTypesById');
  if (!res.ok) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: res.status });
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}
