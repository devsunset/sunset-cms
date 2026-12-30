import Link from 'next/link';

import { pageStrings, type SiteLocale } from '@/features/site/lib/locale';

import { ArticleActions } from './ArticleActions';

export type ArticleNeighbor = Readonly<{ title: string; href: string }>;

/**
 * 상세 본문 하단 내비: 이전 글(더 오래된 글)과 다음 글(더 최근 글)을
 * 대칭 헤어라인으로 나누고, 목록 복귀는 아래 가운데 텍스트 링크로 둔다.
 * 이웃이 없으면 빈 칸을 유지해 정렬이 흔들리지 않게 한다.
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
  return (
    <nav
      aria-label={strings.articleNav}
      className="border-border mt-12 border-t"
    >
      {title ? <ArticleActions title={title} /> : null}
      <div className="divide-border border-border grid grid-cols-2 divide-x border-b">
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
      <p className="py-4 text-center">
        <Link
          href={listHref}
          className="text-primary inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline"
        >
          {listLabel}
        </Link>
      </p>
    </nav>
  );
}
