import Link from 'next/link';

import { pageStrings, type SiteLocale } from '@/features/site/lib/locale';

import { ArticleActions } from './ArticleActions';

export type ArticleNeighbor = Readonly<{ title: string; href: string }>;

/**
 * 상세 본문 하단 내비.
 * 첫 행은 공유·인쇄 버튼(왼쪽)과 목록 복귀(오른쪽)를 같은 높이에 두고,
 * 이전·다음 글은 그 아래 대칭 헤어라인으로 나눈다.
 * 이웃이 없으면 빈 행과 선을 만들지 않는다.
 */
export function ArticleFooterNav({
  listHref,
  listLabel,
  prev,
  next,
  title,
  locale = 'ko',
}: Readonly<{
  listHref: string;
  listLabel: string;
  prev?: ArticleNeighbor | null;
  next?: ArticleNeighbor | null;
  title?: string;
  locale?: SiteLocale;
}>) {
  const strings = pageStrings(locale);
  const hasNeighbors = Boolean(prev || next);
  return (
    <nav
      aria-label={strings.articleNav}
      className="border-border mt-10 border-t pt-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        {title ? <ArticleActions title={title} /> : <span aria-hidden="true" />}
        <Link
          href={listHref}
          className="text-primary inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline"
        >
          {listLabel}
        </Link>
      </div>
      {hasNeighbors ? (
        <div className="divide-border border-border mt-6 grid grid-cols-2 divide-x border-y">
          {prev ? (
            <Link href={prev.href} className="group block min-h-11 py-5 pr-5">
              <span className="text-muted-foreground text-xs font-semibold tracking-[0.14em] uppercase">
                {strings.previousArticle}
              </span>
              <span
                className="text-foreground mt-1.5 line-clamp-2 block text-[15px] leading-snug font-medium break-keep group-hover:underline group-hover:underline-offset-4"
                title={prev.title}
              >
                {prev.title}
              </span>
            </Link>
          ) : (
            <span aria-hidden="true" />
          )}
          {next ? (
            <Link
              href={next.href}
              className="group block min-h-11 py-5 pl-5 text-right"
            >
              <span className="text-muted-foreground text-xs font-semibold tracking-[0.14em] uppercase">
                {strings.nextArticle}
              </span>
              <span
                className="text-foreground mt-1.5 line-clamp-2 block text-[15px] leading-snug font-medium break-keep group-hover:underline group-hover:underline-offset-4"
                title={next.title}
              >
                {next.title}
              </span>
            </Link>
          ) : (
            <span aria-hidden="true" />
          )}
        </div>
      ) : null}
    </nav>
  );
}
