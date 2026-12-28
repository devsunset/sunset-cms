'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

import { RBAC_SESSION_QUERY_KEY } from '@/features/system/rbac/hooks/useRbacSession';
import type { RbacSessionDto } from '@/features/system/rbac/types';

import { AdminLayout } from './AdminLayout';

import { useQueryClient } from '@tanstack/react-query';

/** 팝업 미리보기·Diff 등 AdminLayout(사이드바) 없이 풀폭으로 쓸 경로 접두사 */
const NO_SHELL_PREFIXES = ['/admin/content/contents/preview', '/admin/content/diff'] as const;

type AdminRouteShellProps = Readonly<{
  children: ReactNode;
  userLabel?: string | null;
  userRole?: string | null;
  /** 서버에서 미리 조회한 RBAC 세션. 쿼리 캐시 시딩용(조회 실패 시 null). */
  rbacSession?: RbacSessionDto | null;
}>;

export function AdminRouteShell({ children, userLabel, userRole, rbacSession }: AdminRouteShellProps) {
  const pathname = usePathname();
  const queryClient = useQueryClient();

  // 자식(AdminLayout·페이지)이 렌더되기 전에 캐시를 채워, SSR과 클라이언트
  // 첫 렌더가 같은 권한 상태로 그려지게 한다(hydration mismatch 방지).
  useState(() => {
    if (rbacSession) {
      queryClient.setQueryData(RBAC_SESSION_QUERY_KEY, rbacSession);
    }
    return true;
  });

  // router.refresh() 등으로 서버가 새 세션을 내려주면 캐시도 맞춘다.
  // hydration 이후의 갱신이라 mismatch와 무관하다.
  useEffect(() => {
    if (rbacSession) {
      queryClient.setQueryData(RBAC_SESSION_QUERY_KEY, rbacSession);
    }
  }, [queryClient, rbacSession]);

  const safePathname = pathname ?? '';
  const noShell = NO_SHELL_PREFIXES.some(
    (prefix) => safePathname === prefix || safePathname.startsWith(`${prefix}/`),
  );

  if (noShell) {
    return <>{children}</>;
  }

  return (
    <AdminLayout userLabel={userLabel} userRole={userRole}>
      {children}
    </AdminLayout>
  );
}
