'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * 구 전역 버전 페이지 — 자산 목록으로 안내(딥링크: /admin/assets/list?assetId=&panel=version).
 */
export default function Page() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/assets/list');
  }, [router]);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-700">
      자산 목록으로 이동합니다. 버전 이력은 자산을 연 뒤 세부 정보 패널의 「버전」탭에서 확인할 수 있습니다.
    </div>
  );
}
