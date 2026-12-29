'use client';

import { useEffect } from 'react';
import Link from 'next/link';

type RootErrorProps = Readonly<{
  error: Error & { digest?: string };
  reset: () => void;
}>;

/** 전역 오류 경계: 내부 영문 오류 메시지는 노출하지 않고 한국어 안내만 보여준다. */
export default function RootError({ error, reset }: RootErrorProps) {
  useEffect(() => {
    console.error('[root] 화면 오류', error);
  }, [error]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-slate-100 p-8 text-center dark:bg-slate-950">
      <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
        화면을 불러오는 중 문제가 발생했습니다.
      </p>
      <p className="max-w-[32rem] text-sm text-slate-600 dark:text-slate-400">
        일시적인 오류일 수 있습니다. 다시 시도해 주시고, 문제가 계속되면 관리자에게 문의해 주세요.
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          onClick={reset}
        >
          다시 시도
        </button>
        <Link
          href="/login"
          className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          로그인으로
        </Link>
      </div>
    </div>
  );
}
