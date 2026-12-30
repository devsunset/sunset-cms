import { redirect } from 'next/navigation';

import { AdminDashboardClient } from '@/app/admin/AdminDashboardClient';
import { resolveAdminLandingHref } from '@/features/system/rbac/services/server/resolve-admin-landing-href';
import { getAuthorSessionCookie } from '@/shared/server/author-session-cookie';

export default async function AdminPage() {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (authorSessionCookie == null || authorSessionCookie.length === 0) {
    redirect('/login');
  }
  const landing = await resolveAdminLandingHref(authorSessionCookie);
  if (landing == null) {
    redirect('/login');
  }
  if (landing !== '/admin') {
    redirect(landing);
  }

  return <AdminDashboardClient />;
}
