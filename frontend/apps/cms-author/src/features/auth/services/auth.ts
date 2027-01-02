import { headers } from 'next/headers';

import type {
  AuthorLoginProfile,
  AuthorServerSession,
} from '@/features/auth/types/author-session';

import type { ApiResponse } from '@sunset/api-common';

const CLIENT_UA_HEADER = 'X-Client-User-Agent';

function normalizeRole(role: string): string {
  return role.startsWith('ROLE_') ? role.slice('ROLE_'.length) : role;
}

async function forwardBrowserUa(): Promise<Record<string, string>> {
  try {
    const h = await headers();
    const ua = h.get('user-agent');
    // 로그인 rate limit이 BFF IP 하나로 합산되지 않도록 클라이언트 IP도 넘긴다.
    const forwarded = h.get('x-forwarded-for')?.split(',')[0]?.trim()
      || h.get('x-real-ip')?.trim() || '';
    return {
      ...(ua ? { [CLIENT_UA_HEADER]: ua } : {}),
      ...(/^[0-9a-fA-F:.]{3,64}$/.test(forwarded)
        ? { 'x-forwarded-for': forwarded }
        : {}),
    };
  } catch {
    return {};
  }
}

function getAuthorApiOrigin() {
  const url = process.env.AUTHOR_API_URL;
  if (!url) throw new Error('Missing AUTHOR_API_URL');
  return url.replace(/\/$/, '');
}

/** Node 18+ Set-Cookie 또는 단일 set-cookie 문자열에서 SESSION= 값 추출 */
function extractSessionCookie(response: Response): string | null {
  const getSetCookie = (
    response.headers as unknown as { getSetCookie?: () => string[] }
  ).getSetCookie?.();
  if (getSetCookie?.length) {
    for (const line of getSetCookie) {
      const first = line.split(';')[0]?.trim();
      if (first?.startsWith('SESSION=')) {
        return first;
      }
    }
  }
  const raw = response.headers.get('set-cookie');
  if (!raw) return null;
  const segments = raw.split(/,(?=\s*[A-Za-z0-9_-]+=)/);
  for (const seg of segments) {
    const t = seg.trim();
    if (t.startsWith('SESSION=')) {
      return t.split(';')[0];
    }
  }
  return null;
}

/**
 * Author API 로그인 — 응답 Set-Cookie(SESSION)를 NextAuth 세션에 저장해 BFF가 Redis 세션을 대행한다.
 */
/** SSO 일회용 티켓을 Author 세션으로 교환한다. 티켓은 60초 안에 한 번만 쓸 수 있다. */
export async function loginWithSsoTicket(ticket: string): Promise<AuthorServerSession> {
  const fwd = await forwardBrowserUa();
  const res = await fetch(`${getAuthorApiOrigin()}/api/auth/sso/exchange`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...fwd },
    body: JSON.stringify({ ticket }),
  });
  const cookie = extractSessionCookie(res);
  const body = (await res.json().catch(() => ({}))) as ApiResponse<AuthorLoginProfile>;
  if (!res.ok || !body.success || !cookie || !body.data) {
    throw new Error(body.message ?? 'SSO 로그인에 실패했습니다. 다시 시도하세요.');
  }
  return {
    sessionCookie: cookie,
    userId: body.data.userId,
    displayName: body.data.displayName,
    role: normalizeRole(body.data.role),
    mustChangePassword: body.data.mustChangePassword === true,
  };
}

export async function login(
  userId: string,
  password: string,
  opts?: Readonly<{ force?: boolean }>,
): Promise<AuthorServerSession> {
  const fwd = await forwardBrowserUa();
  const res = await fetch(`${getAuthorApiOrigin()}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...fwd,
    },
    body: JSON.stringify({ userId, password, force: opts?.force ?? false }),
  });

  const cookie = extractSessionCookie(res);
  const body = (await res.json().catch(() => ({}))) as ApiResponse<AuthorLoginProfile>;

  if (!res.ok || !body.success) {
    // 409 takeover 플로우: UI가 분기할 수 있도록 code를 에러 메시지로 전달한다.
    const code = typeof body.code === 'string' && body.code.length > 0 ? body.code : null;
    if (res.status === 409 && code === 'SESSION_ALREADY_ACTIVE') {
      throw new Error('SESSION_ALREADY_ACTIVE');
    }
    if (res.status === 401 && code === 'ACCOUNT_LOCKED') {
      throw new Error('ACCOUNT_LOCKED');
    }
    throw new Error(body.message ?? '로그인에 실패했습니다.');
  }
  if (!cookie) {
    throw new Error('서버 세션 쿠키(SESSION)를 받지 못했습니다.');
  }
  const profile = body.data;
  if (!profile) {
    throw new Error('로그인 응답에 사용자 정보가 없습니다.');
  }
  return {
    sessionCookie: cookie,
    userId: profile.userId,
    displayName: profile.displayName,
    role: normalizeRole(profile.role),
    mustChangePassword: profile.mustChangePassword === true,
  };
}
