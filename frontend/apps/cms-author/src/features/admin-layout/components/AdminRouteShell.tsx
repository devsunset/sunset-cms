'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

import { AdminLayout } from './AdminLayout';

/** 팝업 미리보기·Diff 등 AdminLayout(사이드바) 없이 풀폭으로 쓸 경로 접두사 */
const NO_SHELL_PREFIXES = ['/admin/content/contents/preview', '/admin/content/diff'] as const;

type AdminRouteShellProps = Readonly<{
  children: ReactNode;
  userLabel?: string | null;
  userRole?: string | null;
}>;

export function AdminRouteShell({ children, userLabel, userRole }: AdminRouteShellProps) {
  const pathname = usePathname();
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
