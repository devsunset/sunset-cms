import { redirect } from 'next/navigation';

import { resolveAdminLandingHref } from '@/features/system/rbac/services/server/resolve-admin-landing-href';
import { getAuthorSessionCookie } from '@/shared/server/author-session-cookie';

export default async function Home() {
  const authorSessionCookie = await getAuthorSessionCookie();
  if (authorSessionCookie == null || authorSessionCookie.length === 0) {
    redirect('/login');
  }
  const landing = await resolveAdminLandingHref(authorSessionCookie);
  if (landing == null) {
    redirect('/login');
  }
  redirect(landing);
}
