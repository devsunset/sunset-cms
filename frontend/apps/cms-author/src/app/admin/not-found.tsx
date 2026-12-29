import Link from 'next/link';

/** 관리자 레이아웃 안에서 렌더되는 404 (알 수 없는 /admin 하위 경로). */
export default function AdminNotFound() {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 p-8 text-center">
      <p className="text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100">404</p>
      <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
        요청하신 페이지를 찾을 수 없습니다.
      </p>
      <p className="max-w-[32rem] text-sm text-slate-600 dark:text-slate-400">
        주소가 바뀌었거나 삭제된 페이지일 수 있습니다. 왼쪽 메뉴에서 원하는 화면을 선택해 주세요.
      </p>
      <Link
        href="/admin"
        className="mt-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
      >
        관리자 홈으로 돌아가기
      </Link>
    </div>
  );
}
