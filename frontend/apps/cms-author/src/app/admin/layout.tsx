import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';

import { auth } from '@/auth';
import { AdminRouteShell } from '@/features/admin-layout/components/AdminRouteShell';

type AdminRootLayoutProps = Readonly<{
  children: ReactNode;
}>;

export default async function AdminRootLayout({ children }: AdminRootLayoutProps) {
  const session = await auth();
  if (!session) redirect('/login');

  return (
    <AdminRouteShell userLabel={session.user?.name} userRole={session.user?.role ?? null}>
      {children}
    </AdminRouteShell>
  );
}
