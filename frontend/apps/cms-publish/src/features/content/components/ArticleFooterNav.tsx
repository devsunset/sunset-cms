import Link from 'next/link';

export type ArticleNeighbor = Readonly<{ title: string; href: string }>;

/**
 * 상세 본문 하단 내비: 이전 글(더 오래된 글)·목록 복귀·다음 글(더 최근 글).
 * 이웃이 없으면 빈 칸을 유지해 버튼 정렬이 흔들리지 않게 한다.
 */
export default function ArticleFooterNav({
  listHref,
  listLabel,
  prev,
  next,
}: Readonly<{
  listHref: string;
  listLabel: string;
  prev?: ArticleNeighbor | null;
  next?: ArticleNeighbor | null;
}>) {
  return (
    <nav aria-label="글 이동" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-[1fr_auto_1fr]">
      {prev ? (
        <Link
          href={prev.href}
          className="group flex min-h-11 flex-col justify-center rounded-2xl border border-border bg-card px-4 py-3 shadow-sm transition-colors hover:border-primary/50"
        >
          <span className="text-xs font-semibold text-muted-foreground">&larr; 이전 글</span>
          <span className="mt-0.5 line-clamp-1 break-keep text-sm font-bold group-hover:text-primary" title={prev.title}>
            {prev.title}
          </span>
        </Link>
      ) : (
        <span aria-hidden="true" className="hidden sm:block" />
      )}
      <Link
        href={listHref}
        className="order-first col-span-2 inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-bold shadow-sm transition-colors hover:border-primary/50 hover:text-primary sm:order-none sm:col-span-1"
      >
        {listLabel}
      </Link>
      {next ? (
        <Link
          href={next.href}
          className="group flex min-h-11 flex-col justify-center rounded-2xl border border-border bg-card px-4 py-3 text-right shadow-sm transition-colors hover:border-primary/50"
        >
          <span className="text-xs font-semibold text-muted-foreground">다음 글 &rarr;</span>
          <span className="mt-0.5 line-clamp-1 break-keep text-sm font-bold group-hover:text-primary" title={next.title}>
            {next.title}
          </span>
        </Link>
      ) : (
        <span aria-hidden="true" className="hidden sm:block" />
      )}
    </nav>
  );
}
