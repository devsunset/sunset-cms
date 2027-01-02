'use server';

import { NextRequest, NextResponse } from 'next/server';

import { getAuthorSessionCookie } from '@/shared/server/author-session-cookie';
import { isCrossOriginRequest } from '@/shared/server/csrf-origin';

/**
 * 브랜딩 BFF. 로고·파비콘 업로드는 multipart 본문을 바이트 그대로 전달해야
 * 이미지 파일이 손상되지 않으므로 전용 프록시를 쓴다(텍스트 프록시 금지).
 */

function errorJson(status: number, code: string, message: string) {
  return NextResponse.json({ success: false, code, message, data: null }, { status });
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

function authorApiBase(): string | null {
  const raw = process.env.AUTHOR_API_URL;
  return raw ? raw.replace(/\/$/, '') : null;
}

/** multipart 업로드 프록시(로고·파비콘). */
export async function postBrandingFile(kind: 'logo' | 'favicon', req: NextRequest) {
  const cookie = await requireCookie(req);
  if (cookie instanceof NextResponse) return cookie;
  const base = authorApiBase();
  if (!base) return errorJson(500, 'MISSING_CONFIG', 'AUTHOR_API_URL이 설정되지 않았습니다.');
  const body = await req.arrayBuffer();
  try {
    const res = await fetch(`${base}/api/admin/site/branding/${kind}`, {
      method: 'POST',
      headers: {
        'Content-Type': req.headers.get('content-type') ?? 'multipart/form-data',
        Cookie: cookie,
      },
      body,
    });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: {
        'Content-Type': res.headers.get('content-type') ?? 'application/json',
      },
    });
  } catch {
    return errorJson(503, 'UPSTREAM_UNAVAILABLE', 'Author API에 연결할 수 없습니다.');
  }
}

/** 로고·파비콘 미리보기 파일 프록시. */
export async function getBrandingFile(kind: 'logo' | 'favicon', req: NextRequest) {
  const cookie = await requireCookie(req);
  if (cookie instanceof NextResponse) return cookie;
  const base = authorApiBase();
  if (!base) return errorJson(500, 'MISSING_CONFIG', 'AUTHOR_API_URL이 설정되지 않았습니다.');
  try {
    const res = await fetch(`${base}/api/admin/site/branding/${kind}`, {
      headers: { Cookie: cookie },
      cache: 'no-store',
    });
    const headers = new Headers();
    for (const name of [
      'content-type',
      'content-disposition',
      'x-content-type-options',
      'content-security-policy',
      'cache-control',
    ]) {
      const value = res.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new NextResponse(res.body, { status: res.status, headers });
  } catch {
    return errorJson(503, 'UPSTREAM_UNAVAILABLE', 'Author API에 연결할 수 없습니다.');
  }
}
