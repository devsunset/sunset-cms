import type { RbacSessionDto } from '@/features/system/rbac/types';

import type { ApiResponse } from '@sunset/api-common';

/**
 * Next.js 서버에서 Spring `SESSION` 쿠키로 Author API RBAC 세션을 조회한다.
 * (클라이언트의 `/api/admin/system/rbac/session` 프록시와 동일한 상위 API)
 */
export async function fetchRbacSessionByAuthorCookie(authorSessionCookie: string): Promise<RbacSessionDto | null> {
  if (authorSessionCookie.length === 0) {
    return null;
  }
  const authorApi = process.env.AUTHOR_API_URL;
  if (authorApi == null || authorApi.length === 0) {
    return null;
  }
  const url = `${authorApi.replace(/\/$/, '')}/api/admin/system/rbac/session`;
  try {
    const res = await fetch(url, {
      headers: { Cookie: authorSessionCookie },
      cache: 'no-store',
    });
    const body = (await res.json()) as ApiResponse<RbacSessionDto>;
    if (!res.ok || !body.success || body.data == null) {
      return null;
    }
    return body.data;
  } catch {
    return null;
  }
}
