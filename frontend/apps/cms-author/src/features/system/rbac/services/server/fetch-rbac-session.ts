import type { RbacSessionResponse } from '@/features/system/rbac/types';

import type { ApiResponse } from '@sunset/api-common';

/**
 * RBAC 세션 조회 결과.
 * - ok: 세션 유효
 * - unauthorized: 백엔드가 인증 실패(401/403)로 거부 — 재로그인 필요
 * - unavailable: 백엔드 중단/5xx/설정 누락 등 장애 — 세션 유효 여부를 알 수 없음.
 *   장애를 로그아웃으로 오인해 로그인 화면으로 보내면 안 된다.
 */
export type RbacSessionFetchResult =
  | Readonly<{ kind: 'ok'; session: RbacSessionResponse }>
  | Readonly<{ kind: 'unauthorized' }>
  | Readonly<{ kind: 'unavailable' }>;

/**
 * Next.js 서버에서 Spring `SESSION` 쿠키로 Author API RBAC 세션을 조회한다.
 * (클라이언트의 `/api/admin/system/rbac/session` 프록시와 동일한 상위 API)
 */
export async function fetchRbacSessionResultByAuthorCookie(
  authorSessionCookie: string,
): Promise<RbacSessionFetchResult> {
  if (authorSessionCookie.length === 0) {
    return { kind: 'unauthorized' };
  }
  const authorApi = process.env.AUTHOR_API_URL;
  if (authorApi == null || authorApi.length === 0) {
    return { kind: 'unavailable' };
  }
  const url = `${authorApi.replace(/\/$/, '')}/api/admin/system/rbac/session`;
  try {
    const res = await fetch(url, {
      headers: { Cookie: authorSessionCookie },
      cache: 'no-store',
    });
    if (res.status === 401 || res.status === 403) {
      return { kind: 'unauthorized' };
    }
    if (!res.ok) {
      return { kind: 'unavailable' };
    }
    const body = (await res.json()) as ApiResponse<RbacSessionResponse>;
    if (!body.success || body.data == null) {
      return { kind: 'unavailable' };
    }
    return { kind: 'ok', session: body.data };
  } catch {
    return { kind: 'unavailable' };
  }
}

export async function fetchRbacSessionByAuthorCookie(
  authorSessionCookie: string,
): Promise<RbacSessionResponse | null> {
  const result = await fetchRbacSessionResultByAuthorCookie(authorSessionCookie);
  return result.kind === 'ok' ? result.session : null;
}
