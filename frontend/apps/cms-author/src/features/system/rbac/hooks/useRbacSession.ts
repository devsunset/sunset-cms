'use client';

import { useCallback, useMemo } from 'react';

import type { RbacAction, RbacSessionResponse } from '@/features/system/rbac/types';

import { apiFetchJson } from '@sunset/api-common';
import { useQuery } from '@tanstack/react-query';

/** 그룹 구성원·권한 변경 후 세션 권한·메뉴를 다시 받기 위해 무효화에 사용한다. */
export const RBAC_SESSION_QUERY_KEY = ['rbac-session'] as const;

export function useRbacSession(): Readonly<{
  session: RbacSessionResponse | null;
  loading: boolean;
  error: boolean;
}> {
  const q = useQuery({
    queryKey: RBAC_SESSION_QUERY_KEY,
    queryFn: async () => {
      const body = await apiFetchJson<RbacSessionResponse>('/api/admin/system/rbac/session', { credentials: 'same-origin' });
      if (body.success && body.data) {
        return body.data;
      }
      throw new Error(body.message ?? 'RBAC 세션을 불러오지 못했습니다.');
    },
    // 로그인 이후 RBAC 세션은 자주 변하지 않으므로, 화면 전환/포커스에 따른 재조회는 하지 않는다.
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 1000 * 60 * 60, // 1h
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: 1,
  });

  return { session: q.data ?? null, loading: q.isLoading, error: q.isError };
}

/**
 * RBAC 세션의 `permissionKeys`(resource:action)로 허용 여부를 판단한다.
 * `superAdmin`이면 백엔드와 동일하게 전 권한 허용으로 간주한다.
 */
export function canPermission(
  session: RbacSessionResponse | null,
  resource: string,
  action: RbacAction,
): boolean {
  return canPermissionKey(session, `${resource}:${action}`);
}

/** 내부 유틸: 액션이 런타임 문자열인 경우(드문 케이스) */
export function canPermissionUnsafe(
  session: RbacSessionResponse | null,
  resource: string,
  action: string,
): boolean {
  return canPermissionKey(session, `${resource}:${action}`);
}

function canPermissionKey(session: RbacSessionResponse | null, key: string): boolean {
  if (session?.superAdmin) return true;
  if (!session?.permissionKeys) return false;
  return session.permissionKeys.includes(key);
}

/** `canPermission`을 세션과 함께 쓰기 위한 훅 */
export function useCan(): Readonly<{
  session: RbacSessionResponse | null;
  loading: boolean;
  error: boolean;
  can: (resource: string, action: RbacAction) => boolean;
}> {
  const { session, loading, error } = useRbacSession();
  const can = useCallback(
    (resource: string, action: RbacAction) => canPermission(session, resource, action),
    [session],
  );
  return useMemo(
    () => ({ session, loading, error, can }),
    [session, loading, error, can],
  );
}
