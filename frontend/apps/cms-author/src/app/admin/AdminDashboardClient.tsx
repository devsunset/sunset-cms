'use client';

import dynamic from 'next/dynamic';

const DashboardHome = dynamic(() => import('@/features/home/dashboard/components/DashboardHome').then((m) => ({ default: m.DashboardHome })), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[220px] items-center justify-center rounded-lg border border-slate-200 bg-white p-10">
      <p className="text-sm text-slate-600">대시보드를 불러오는 중…</p>
    </div>
  ),
});

/** 서버 `page.tsx`에서 `dynamic({ ssr:false })`를 쓸 수 없어 클라이언트 래퍼로 분리 */
export function AdminDashboardClient() {
  return <DashboardHome />;
}
