'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Home, RefreshCw } from 'lucide-react';

type AdminErrorProps = Readonly<{
  error: Error & { digest?: string };
  reset: () => void;
}>;

/** 관리자 오류 경계: 내부 영문 오류 메시지는 노출하지 않고 한국어 안내만 보여준다. */
export default function AdminError({ error, reset }: AdminErrorProps) {
  useEffect(() => {
    // 원인 파악용으로만 콘솔에 남기고 화면에는 표시하지 않는다.
    console.error('[admin] 화면 오류', error);
  }, [error]);

  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 p-8 text-center">
      <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
        화면을 불러오는 중 문제가 발생했습니다.
      </p>
      <p className="max-w-[32rem] text-sm text-slate-600 dark:text-slate-400">
        일시적인 오류일 수 있습니다. 다시 시도해 주시고, 문제가 계속되면 관리자에게 문의해 주세요.
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          onClick={reset}
        >
          <RefreshCw className="h-4 w-4" aria-hidden />
          다시 시도
        </button>
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <Home className="h-4 w-4" aria-hidden />
          관리자 홈으로
        </Link>
      </div>
    </div>
  );
}
