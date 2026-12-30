import Link from 'next/link';

export type CmsNotFoundPageProps = Readonly<{
  /** 기본 `/` */
  homeHref?: string;
  /** 루트 요소 추가 클래스(공개 화면 CSS 테마 키 등). */
  className?: string;
}>;

/**
 * Publish/Author 등 Next 앱의 `app/not-found.tsx`에서 그대로 쓰는 404 본문.
 * 디자인 변경은 이 컴포넌트만 수정하면 됩니다.
 */
export function CmsNotFoundPage(props: CmsNotFoundPageProps) {
  const homeHref = props.homeHref ?? '/';
  return (
    <div
      className={`flex min-h-[50vh] flex-col items-center justify-center gap-6 py-16 text-center ${props.className ?? ''}`}
    >
      <p className="text-muted-foreground text-6xl font-semibold tabular-nums">
        404
      </p>
      <h1 className="text-foreground text-xl font-semibold">
        페이지를 찾을 수 없습니다
      </h1>
      <Link
        href={homeHref}
        className="bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm font-medium hover:opacity-90"
      >
        홈으로
      </Link>
    </div>
  );
}
