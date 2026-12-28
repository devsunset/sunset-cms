import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';

import { auth } from '@/auth';
import { AdminRouteShell } from '@/features/admin-layout/components/AdminRouteShell';
import { fetchRbacSessionByAuthorCookie } from '@/features/system/rbac/server/fetch-rbac-session';
import { getAuthorSessionCookie } from '@/shared/server/author-session-cookie';

type AdminRootLayoutProps = Readonly<{
  children: ReactNode;
}>;

export default async function AdminRootLayout({ children }: AdminRootLayoutProps) {
  const session = await auth();
  if (!session) redirect('/login');

  // RBAC 세션을 서버에서 미리 조회해 클라이언트 쿼리 캐시에 시딩한다.
  // 시딩이 없으면 SSR은 권한 없음(버튼 숨김)으로 렌더되고, hydration 도중
  // 클라이언트 조회가 먼저 끝나면 권한 버튼이 끼어들어 hydration mismatch
  // (React #418)가 간헐적으로 발생한다. 조회 실패 시 null을 넘겨 기존처럼
  // 클라이언트 조회로 폴백한다.
  const authorSessionCookie = await getAuthorSessionCookie();
  const rbacSession = authorSessionCookie
    ? await fetchRbacSessionByAuthorCookie(authorSessionCookie)
    : null;

  return (
    <AdminRouteShell
      userLabel={session.user?.name}
      userRole={session.user?.role ?? null}
      rbacSession={rbacSession}
    >
      {children}
    </AdminRouteShell>
  );
}
