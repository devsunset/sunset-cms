'use client';

import Link from 'next/link';

export type CmsErrorPageProps = Readonly<{
  /** Next.js `error.tsx`의 `reset` */
  onRetry: () => void;
  /** 기본 `/` */
  homeHref?: string;
  /** 루트 요소 추가 클래스(공개 화면 CSS 테마 키 등). */
  className?: string;
}>;

/**
 * 서버·클라이언트 런타임 오류 시 `app/error.tsx`에서 사용.
 * 레이아웃 톤은 CmsNotFoundPage(404)와 동일.
 */
export function CmsErrorPage(props: CmsErrorPageProps) {
  const homeHref = props.homeHref ?? '/';
  return (
    <div
      className={`flex min-h-[50vh] flex-col items-center justify-center gap-6 py-16 text-center ${props.className ?? ''}`}
    >
      <p className="text-muted-foreground text-6xl font-semibold tabular-nums">
        500
      </p>
      <h1 className="text-foreground text-xl font-semibold">
        일시적인 오류가 발생했습니다
      </h1>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={props.onRetry}
          className="bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm font-medium hover:opacity-90"
        >
          다시 시도
        </button>
        <Link
          href={homeHref}
          className="border-border bg-background text-foreground hover:bg-muted rounded-md border px-4 py-2 text-sm font-medium"
        >
          홈으로
        </Link>
      </div>
    </div>
  );
}
