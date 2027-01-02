'use server';

import { NextRequest, NextResponse } from 'next/server';

import { getAuthorSessionCookie } from '@/shared/server/author-session-cookie';
import { isCrossOriginRequest } from '@/shared/server/csrf-origin';

const AUTHOR_API_URL = process.env.AUTHOR_API_URL;
if (!AUTHOR_API_URL) throw new Error('Missing AUTHOR_API_URL');

const CLIENT_UA_HEADER = 'X-Client-User-Agent';

function forwardBrowserUa(req: NextRequest): Record<string, string> {
  const ua = req.headers.get('user-agent');
  return ua ? { [CLIENT_UA_HEADER]: ua } : {};
}

function errorJson(status: number, code: string, message: string) {
  return NextResponse.json(
    { success: false, code, message, data: null },
    { status },
  );
}

async function requireCookie(req: NextRequest): Promise<string | NextResponse> {
  if (req.method !== 'GET' && isCrossOriginRequest(req)) {
    return errorJson(403, 'FORBIDDEN', '요청 출처를 확인할 수 없습니다.');
  }
  const cookie = await getAuthorSessionCookie();
  if (!cookie) {
    return errorJson(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
  }
  return cookie;
}

/** JSON 응답 프록시(요약·이력). */
async function proxyJsonGet(req: NextRequest, upstreamPath: string) {
  const cookie = await requireCookie(req);
  if (cookie instanceof NextResponse) return cookie;
  const { searchParams } = new URL(req.url);
  const qs = searchParams.toString();
  const res = await fetch(`${AUTHOR_API_URL}${upstreamPath}${qs ? `?${qs}` : ''}`, {
    headers: { Cookie: cookie, ...forwardBrowserUa(req) },
    cache: 'no-store',
  });
  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { 'Content-Type': res.headers.get('content-type') ?? 'application/json' },
  });
}

export async function getBackupSummary(req: NextRequest) {
  return proxyJsonGet(req, '/api/system/backup/summary');
}

export async function getBackupHistory(req: NextRequest) {
  return proxyJsonGet(req, '/api/system/backup/history');
}

/** 백업 내보내기: 파일 바이트와 Content-Disposition을 그대로 전달한다. */
export async function postBackupExport(req: NextRequest) {
  const cookie = await requireCookie(req);
  if (cookie instanceof NextResponse) return cookie;
  const body = await req.text();
  const res = await fetch(`${AUTHOR_API_URL}/api/system/backup/export`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookie,
      ...forwardBrowserUa(req),
    },
    body: body.length > 0 ? body : '{}',
  });
  const headers = new Headers();
  for (const name of ['content-type', 'content-disposition']) {
    const value = res.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new NextResponse(res.body, { status: res.status, headers });
}

/** 미리보기·복원: multipart 본문을 바이트 그대로 전달한다(압축 파일 손상 방지). */
async function proxyMultipart(req: NextRequest, upstreamPath: string) {
  const cookie = await requireCookie(req);
  if (cookie instanceof NextResponse) return cookie;
  const body = await req.arrayBuffer();
  const res = await fetch(`${AUTHOR_API_URL}${upstreamPath}`, {
    method: 'POST',
    headers: {
      'Content-Type': req.headers.get('content-type') ?? 'multipart/form-data',
      Cookie: cookie,
      ...forwardBrowserUa(req),
    },
    body,
  });
  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { 'Content-Type': res.headers.get('content-type') ?? 'application/json' },
  });
}

export async function postBackupPreview(req: NextRequest) {
  return proxyMultipart(req, '/api/system/backup/preview');
}

export async function postBackupRestore(req: NextRequest) {
  return proxyMultipart(req, '/api/system/backup/restore');
}
