import Link from 'next/link';

export type CmsNotFoundPageProps = Readonly<{
  /** 기본 `/` */
  homeHref?: string;
}>;

/**
 * Publish/Author 등 Next 앱의 `app/not-found.tsx`에서 그대로 쓰는 404 본문.
 * 디자인 변경은 이 컴포넌트만 수정하면 됩니다.
 */
export function CmsNotFoundPage(props: CmsNotFoundPageProps) {
  const homeHref = props.homeHref ?? '/';
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-6 py-16 text-center">
      <p className="text-6xl font-semibold tabular-nums text-muted-foreground">404</p>
      <h1 className="text-xl font-semibold text-foreground">페이지를 찾을 수 없습니다</h1>
      <Link
        href={homeHref}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
      >
        홈으로
      </Link>
    </div>
  );
}
