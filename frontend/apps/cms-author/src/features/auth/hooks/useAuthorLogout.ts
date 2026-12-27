'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';

import { apiFetchJson } from '@sunset/api-common';

/** Author API 세션 무효화 후 NextAuth 로그아웃·로그인 이동 */
export function useAuthorLogout(): () => Promise<void> {
  const router = useRouter();

  return useCallback(async () => {
    try {
      await apiFetchJson<null>('/api/auth/logout-author', { method: 'POST' });
    } catch {
      // Author 세션 무효화 실패해도 클라이언트 세션은 정리
    }
    await signOut({ redirect: false });
    router.replace('/login');
  }, [router]);
}
