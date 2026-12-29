import Link from 'next/link';

/** 전역 404: 한국어 안내와 복귀 링크를 제공한다. */
export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-slate-100 p-8 text-center dark:bg-slate-950">
      <p className="text-sm font-semibold tracking-wider text-slate-500">SUNSET CMS</p>
      <p className="text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100">404</p>
      <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
        요청하신 페이지를 찾을 수 없습니다.
      </p>
      <p className="max-w-[32rem] text-sm text-slate-600 dark:text-slate-400">
        주소가 바뀌었거나 삭제된 페이지일 수 있습니다.
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        <Link
          href="/admin"
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          관리자 홈으로
        </Link>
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
