import { redirect } from 'next/navigation';

import { auth } from '@/auth';

/** 헤더「내정보」→ 본인 사용자 상세로 이동 */
export default async function AdminMePage() {
  const session = await auth();
  const id = session?.user?.id;
  if (id == null || id === '') {
    redirect('/login');
  }
  redirect(`/admin/system/users/${id}`);
}
