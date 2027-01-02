'use server';

import { headers } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import type {
  ContentCreateRequest,
  ContentResponse,
  ContentUpdateRequest,
} from '@/features/content/types/types/content';
import { getAuthorSessionCookie } from '@/shared/server/author-session-cookie';
import { isCrossOriginRequest } from '@/shared/server/csrf-origin';

import type { ApiResponse } from '@sunset/api-common';

const AUTHOR_API_URL = process.env.AUTHOR_API_URL;
if (!AUTHOR_API_URL) throw new Error('Missing AUTHOR_API_URL');

const CLIENT_UA_HEADER = 'X-Client-User-Agent';

/** Route Handler: 브라우저 → Next 요청의 User-Agent를 Author API 감사 로그용으로 전달 */
function forwardBrowserUaFromRequest(req: NextRequest | null): Record<string, string> {
  if (!req) return {};
  const ua = req.headers.get('user-agent');
  return ua ? { [CLIENT_UA_HEADER]: ua } : {};
}

/** Server Action: 현재 요청의 User-Agent를 Author API로 전달 */
async function forwardBrowserUaFromIncoming(): Promise<Record<string, string>> {
  try {
    const h = await headers();
    const ua = h.get('user-agent');
    return ua ? { [CLIENT_UA_HEADER]: ua } : {};
  } catch {
    return {};
  }
}

async function requireAuthorSessionCookie() {
  const authorSessionCookie = await getAuthorSessionCookie();
  const cookie = authorSessionCookie;
  if (!cookie) throw new Error('Unauthorized');
  return cookie;
}

function errorResponse<T>(
  message: string,
  code = 'CLIENT_ERROR',
): ApiResponse<T> {
  return {
    success: false,
    code,
    message,
    data: null,
    timestamp: new Date().toISOString(),
  };
}

async function fetchAndParse<T>(
  url: string,
  init: RequestInit,
): Promise<ApiResponse<T>> {
  try {
    const res = await fetch(url, init);
    const text = await res.text();
    let json: ApiResponse<T>;
    try {
      json = (text.length > 0 ? JSON.parse(text) : {}) as ApiResponse<T>;
    } catch (e) {
      console.error('[content.fetchAndParse] JSON parse failed', {
        url,
        method: init.method ?? 'GET',
        status: res.status,
        statusText: res.statusText,
        bodySample: text.slice(0, 400),
        error: e,
      });
      return errorResponse(`응답 JSON 파싱 실패 (${res.status})`, 'INVALID_JSON');
    }
    if (!res.ok) {
      return {
        ...json,
        success: false,
        message: json.message ?? `요청 실패 (${res.status})`,
      };
    }
    return json;
  } catch (e) {
    return errorResponse(
      e instanceof Error ? e.message : '서버에 연결할 수 없습니다.',
      'NETWORK_ERROR',
    );
  }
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

// Server Actions
export async function createContent(body: ContentCreateRequest) {
  const sessionCookie = await requireAuthorSessionCookie();
  const fwd = await forwardBrowserUaFromIncoming();
  return fetchAndParse<ContentResponse>(`${AUTHOR_API_URL}/api/content/contents`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: sessionCookie,
      ...fwd,
    },
    body: JSON.stringify(body),
  });
}

export async function updateContent(id: number, body: ContentUpdateRequest) {
  const sessionCookie = await requireAuthorSessionCookie();
  const fwd = await forwardBrowserUaFromIncoming();
  return fetchAndParse<unknown>(`${AUTHOR_API_URL}/api/content/contents/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Cookie: sessionCookie,
      ...fwd,
    },
    body: JSON.stringify(body),
  });
}

export async function deleteContent(id: number) {
  const sessionCookie = await requireAuthorSessionCookie();
  const fwd = await forwardBrowserUaFromIncoming();
  return fetchAndParse<null>(`${AUTHOR_API_URL}/api/content/contents/${id}`, {
    method: 'DELETE',
    headers: { Cookie: sessionCookie, ...fwd },
  });
}

export async function publishContent(id: number) {
  const sessionCookie = await requireAuthorSessionCookie();
  const fwd = await forwardBrowserUaFromIncoming();
  return fetchAndParse<unknown>(`${AUTHOR_API_URL}/api/content/contents/${id}/publish`, {
    method: 'POST',
    headers: { Cookie: sessionCookie, ...fwd },
  });
}

export async function archiveContent(id: number) {
  const sessionCookie = await requireAuthorSessionCookie();
  const fwd = await forwardBrowserUaFromIncoming();
  return fetchAndParse<unknown>(`${AUTHOR_API_URL}/api/content/contents/${id}/archive`, {
    method: 'POST',
    headers: { Cookie: sessionCookie, ...fwd },
  });
}

export async function submitContentApproval(id: number) {
  const sessionCookie = await requireAuthorSessionCookie();
  const fwd = await forwardBrowserUaFromIncoming();
  return fetchAndParse<unknown>(`${AUTHOR_API_URL}/api/content/contents/${id}/workflow/submit`, {
    method: 'POST',
    headers: { Cookie: sessionCookie, ...fwd },
  });
}

export async function rejectContentApproval(id: number, comment?: string) {
  const sessionCookie = await requireAuthorSessionCookie();
  const fwd = await forwardBrowserUaFromIncoming();
  const qp = comment && comment.trim().length > 0
    ? `?comment=${encodeURIComponent(comment)}`
    : '';
  return fetchAndParse<unknown>(`${AUTHOR_API_URL}/api/content/contents/${id}/workflow/reject${qp}`, {
    method: 'POST',
    headers: { Cookie: sessionCookie, ...fwd },
  });
}

export async function approveContentApproval(id: number) {
  const sessionCookie = await requireAuthorSessionCookie();
  const fwd = await forwardBrowserUaFromIncoming();
  return fetchAndParse<unknown>(`${AUTHOR_API_URL}/api/content/contents/${id}/workflow/approve`, {
    method: 'POST',
    headers: { Cookie: sessionCookie, ...fwd },
  });
}

export async function getContentDiff(id: number) {
  const sessionCookie = await requireAuthorSessionCookie();
  const fwd = await forwardBrowserUaFromIncoming();
  return fetchAndParse<unknown>(`${AUTHOR_API_URL}/api/content/contents/${id}/diff`, {
    method: 'GET',
    headers: { Cookie: sessionCookie, ...fwd },
  });
}

// Next.js API Route handlers (aliased from app/api/.../route.ts)
export async function getContents(req: NextRequest) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const page = searchParams.get('page') ?? '0';
  const size = searchParams.get('size') ?? '10';
  const id = searchParams.get('id');
  const siteNodeId = searchParams.get('siteNodeId');
  const includeDescendants = searchParams.get('includeDescendants') ?? 'true';
  const q = searchParams.get('q');
  const title = searchParams.get('title');
  const slug = searchParams.get('slug');
  const author = searchParams.get('author');
  const status = searchParams.get('status');
  const serviceStatus = searchParams.get('serviceStatus');
  const serviceStatusAtFrom = searchParams.get('serviceStatusAtFrom');
  const serviceStatusAtTo = searchParams.get('serviceStatusAtTo');
  const workflowStatus = searchParams.get('workflowStatus');
  const workflowStatusAtFrom = searchParams.get('workflowStatusAtFrom');
  const workflowStatusAtTo = searchParams.get('workflowStatusAtTo');
  const serviceStatusActor = searchParams.get('serviceStatusActor');
  const workflowStatusActor = searchParams.get('workflowStatusActor');
  const sortBy = searchParams.get('sortBy');
  const sortDir = searchParams.get('sortDir');
  const siteNodeQp = siteNodeId != null && siteNodeId.length > 0
    ? `&siteNodeId=${encodeURIComponent(siteNodeId)}&includeDescendants=${encodeURIComponent(includeDescendants)}`
    : '';
  const filterParts: string[] = [];
  const maybe = (key: string, value: string | null) => {
    if (value == null || value.length === 0) {
      return;
    }
    filterParts.push(`&${key}=${encodeURIComponent(value)}`);
  };
  maybe('id', id);
  maybe('q', q);
  maybe('title', title);
  maybe('slug', slug);
  maybe('author', author);
  maybe('status', status);
  maybe('serviceStatus', serviceStatus);
  maybe('serviceStatusAtFrom', serviceStatusAtFrom);
  maybe('serviceStatusAtTo', serviceStatusAtTo);
  maybe('workflowStatus', workflowStatus);
  maybe('workflowStatusAtFrom', workflowStatusAtFrom);
  maybe('workflowStatusAtTo', workflowStatusAtTo);
  maybe('serviceStatusActor', serviceStatusActor);
  maybe('workflowStatusActor', workflowStatusActor);
  const filterQp = filterParts.join('');
  const sortQp = sortBy != null && sortBy.length > 0
    ? `&sortBy=${encodeURIComponent(sortBy)}&sortDir=${encodeURIComponent(sortDir ?? 'desc')}`
    : '';

  const res = await fetch(`${AUTHOR_API_URL}/api/content/contents?page=${page}&size=${size}${siteNodeQp}${filterQp}${sortQp}`, {
    headers: {
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(req),
    },
  });
  const data = await parseRouteJson(res, 'content.getContents');
  if (!res.ok) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: res.status });
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}

export async function getPendingContents(req: NextRequest) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const upstream = new URLSearchParams();
  upstream.set('page', searchParams.get('page') ?? '0');
  upstream.set('size', searchParams.get('size') ?? '10');
  for (const key of ['q', 'sortBy', 'sortDir'] as const) {
    const value = searchParams.get(key)?.trim();
    if (value != null && value.length > 0) upstream.set(key, value);
  }
  const res = await fetch(
    `${AUTHOR_API_URL}/api/content/contents/workflow/pending?${upstream.toString()}`,
    {
      headers: {
        Cookie: authorSessionCookie,
        ...forwardBrowserUaFromRequest(req),
      },
    },
  );
  const data = await parseRouteJson(res, 'content.getPendingContents');
  if (!res.ok) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: res.status });
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}

export async function postContents(req: NextRequest) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const res = await fetch(`${AUTHOR_API_URL}/api/content/contents`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(req),
    },
    body: JSON.stringify(body),
  });
  const data = await parseRouteJson(res, 'content.postContents');
  if (!res.ok) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: res.status });
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}

export async function getContent(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const res = await fetch(`${AUTHOR_API_URL}/api/content/contents/${id}`, {
    headers: {
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(_req),
    },
  });
  const data = await parseRouteJson(res, 'content.getContent');
  if (!res.ok) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: res.status });
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}

export async function getContentBySlug(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { slug } = await params;
  const encoded = encodeURIComponent(slug);
  const res = await fetch(`${AUTHOR_API_URL}/api/content/contents/by-slug/${encoded}`, {
    headers: {
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(_req),
    },
  });
  const data = await parseRouteJson(res, 'content.getContentBySlug');
  if (!res.ok) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: res.status });
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}

export async function getContentLiveBySlug(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { slug } = await params;
  const encoded = encodeURIComponent(slug);
  const res = await fetch(`${AUTHOR_API_URL}/api/content/contents/by-slug/${encoded}/live`, {
    headers: {
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(_req),
    },
  });
  const data = await parseRouteJson(res, 'content.getContentLiveBySlug');
  if (!res.ok) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: res.status });
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}

export async function getContentLiveById(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const res = await fetch(`${AUTHOR_API_URL}/api/content/contents/${id}/live`, {
    headers: {
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(_req),
    },
  });
  const data = await parseRouteJson(res, 'content.getContentLiveById');
  if (!res.ok) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: res.status });
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}

export async function getContentRevisionById(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const res = await fetch(`${AUTHOR_API_URL}/api/content/contents/${id}/revision`, {
    headers: {
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(_req),
    },
  });
  const data = await parseRouteJson(res, 'content.getContentRevisionById');
  if (!res.ok) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: res.status });
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}

export async function getContentRevisionBySlug(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { slug } = await params;
  const encoded = encodeURIComponent(slug);
  const res = await fetch(`${AUTHOR_API_URL}/api/content/contents/by-slug/${encoded}/revision`, {
    headers: {
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(_req),
    },
  });
  const data = await parseRouteJson(res, 'content.getContentRevisionBySlug');
  if (!res.ok) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: res.status });
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}

export async function putContent(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const body = await req.json();
  const res = await fetch(`${AUTHOR_API_URL}/api/content/contents/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(req),
    },
    body: JSON.stringify(body),
  });
  const data = await parseRouteJson(res, 'content.putContent');
  if (!res.ok) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: res.status });
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}

export async function deleteContentById(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const res = await fetch(`${AUTHOR_API_URL}/api/content/contents/${id}`, {
    method: 'DELETE',
    headers: {
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(_req),
    },
  });
  const data = await parseRouteJson(res, 'content.deleteContentById');
  if (!res.ok) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: res.status });
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}



// ── 휴지통·예약 발행·리비전 이력 (배치 D) ─────────────────────────────

export async function restoreContentFromTrash(id: number) {
  const sessionCookie = await requireAuthorSessionCookie();
  const fwd = await forwardBrowserUaFromIncoming();
  return fetchAndParse<ContentResponse>(
    `${AUTHOR_API_URL}/api/content/contents/${id}/trash/restore`,
    {
      method: 'POST',
      headers: { Cookie: sessionCookie, ...fwd },
    },
  );
}

export async function purgeContentFromTrash(id: number) {
  const sessionCookie = await requireAuthorSessionCookie();
  const fwd = await forwardBrowserUaFromIncoming();
  return fetchAndParse<null>(
    `${AUTHOR_API_URL}/api/content/contents/${id}/trash/purge`,
    {
      method: 'DELETE',
      headers: { Cookie: sessionCookie, ...fwd },
    },
  );
}

export async function scheduleContent(id: number, scheduledPublishAt: string) {
  const sessionCookie = await requireAuthorSessionCookie();
  const fwd = await forwardBrowserUaFromIncoming();
  return fetchAndParse<ContentResponse>(
    `${AUTHOR_API_URL}/api/content/contents/${id}/workflow/schedule`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sessionCookie,
        ...fwd,
      },
      body: JSON.stringify({ scheduledPublishAt }),
    },
  );
}

export async function cancelContentSchedule(id: number) {
  const sessionCookie = await requireAuthorSessionCookie();
  const fwd = await forwardBrowserUaFromIncoming();
  return fetchAndParse<ContentResponse>(
    `${AUTHOR_API_URL}/api/content/contents/${id}/workflow/schedule/cancel`,
    {
      method: 'POST',
      headers: { Cookie: sessionCookie, ...fwd },
    },
  );
}

export async function restoreContentRevision(
  id: number,
  revisionId: number,
  lockToken?: string | null,
) {
  const sessionCookie = await requireAuthorSessionCookie();
  const fwd = await forwardBrowserUaFromIncoming();
  const qp =
    lockToken != null && lockToken.length > 0
      ? `?lockToken=${encodeURIComponent(lockToken)}`
      : '';
  return fetchAndParse<ContentResponse>(
    `${AUTHOR_API_URL}/api/content/contents/${id}/revisions/${revisionId}/restore${qp}`,
    {
      method: 'POST',
      headers: { Cookie: sessionCookie, ...fwd },
    },
  );
}

async function proxyContentGet(
  req: NextRequest,
  upstreamPath: string,
  context: string,
) {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const res = await fetch(`${AUTHOR_API_URL}${upstreamPath}`, {
    headers: {
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(req),
    },
  });
  const data = await parseRouteJson(res, context);
  if (!res.ok) {
    return NextResponse.json(toErrorPayload(data, res.status), {
      status: res.status,
    });
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), {
      status: 502,
    });
  }
  return NextResponse.json(data, { status: res.status });
}

export async function getContentTrash(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const upstream = new URLSearchParams();
  upstream.set('page', searchParams.get('page') ?? '0');
  upstream.set('size', searchParams.get('size') ?? '20');
  const q = searchParams.get('q')?.trim();
  if (q != null && q.length > 0) upstream.set('q', q);
  return proxyContentGet(
    req,
    `/api/content/contents/trash?${upstream.toString()}`,
    'content.getContentTrash',
  );
}

export async function getContentRevisions(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const upstream = new URLSearchParams();
  upstream.set('page', searchParams.get('page') ?? '0');
  upstream.set('size', searchParams.get('size') ?? '20');
  return proxyContentGet(
    req,
    `/api/content/contents/${encodeURIComponent(id)}/revisions?${upstream.toString()}`,
    'content.getContentRevisions',
  );
}

export async function getContentRevisionDiff(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const upstream = new URLSearchParams();
  for (const key of ['fromRevisionId', 'toRevisionId'] as const) {
    const value = searchParams.get(key)?.trim();
    if (value != null && value.length > 0) upstream.set(key, value);
  }
  return proxyContentGet(
    req,
    `/api/content/contents/${encodeURIComponent(id)}/revisions/diff?${upstream.toString()}`,
    'content.getContentRevisionDiff',
  );
}

// ── 편집 잠금 프록시 ────────────────────────────────────────────────

const CONTENT_LOCK_ACTIONS = new Set([
  'acquire',
  'heartbeat',
  'release',
  'force-release',
]);

/**
 * 편집 잠금 API 프록시. sendBeacon(text/plain)으로 오는 해제 요청도
 * JSON으로 바꿔 전달한다.
 */
export async function proxyContentLock(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; action: string }> },
) {
  if (req.method !== 'GET' && isCrossOriginRequest(req)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const authorSessionCookie = await getAuthorSessionCookie();
  if (!authorSessionCookie)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id, action } = await params;
  const isStatus = action === 'status';
  if (!isStatus && !CONTENT_LOCK_ACTIONS.has(action)) {
    return NextResponse.json(
      { success: false, code: 'NOT_FOUND', message: '알 수 없는 잠금 동작입니다.', data: null },
      { status: 404 },
    );
  }
  if ((isStatus && req.method !== 'GET') || (!isStatus && req.method !== 'POST')) {
    return NextResponse.json(
      { success: false, code: 'METHOD_NOT_ALLOWED', message: '허용되지 않은 요청 방식입니다.', data: null },
      { status: 405 },
    );
  }
  const body = req.method === 'POST' ? await req.text() : '';
  const upstreamPath = isStatus
    ? `/api/content/contents/${encodeURIComponent(id)}/lock`
    : `/api/content/contents/${encodeURIComponent(id)}/lock/${action}`;
  let requestBody: string | undefined;
  if (req.method === 'POST') {
    requestBody = body.length > 0 ? body : '{}';
  }
  const res = await fetch(`${AUTHOR_API_URL}${upstreamPath}`, {
    method: req.method,
    headers: {
      'Content-Type': 'application/json',
      Cookie: authorSessionCookie,
      ...forwardBrowserUaFromRequest(req),
    },
    body: requestBody,
  });
  const data = await parseRouteJson(res, 'content.proxyContentLock');
  if (!res.ok) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: res.status });
  }
  if (data == null) {
    return NextResponse.json(toErrorPayload(data, res.status), { status: 502 });
  }
  return NextResponse.json(data, { status: res.status });
}
