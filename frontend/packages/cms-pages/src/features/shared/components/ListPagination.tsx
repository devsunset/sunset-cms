import Link from 'next/link';

import {
  localizedScreenHref,
  type ScreenLocale,
  screenText,
} from '../../../lib/locale';
import { withPublicPathSuffix } from '../../../lib/public-path-suffix';

/**
 * 목록 페이지네이션(서버 렌더 링크 방식).
 * 현재 페이지 주변 5개 번호와 이전·다음을 보여 주고, 1페이지뿐이면 숨긴다.
 */
export function ListPagination({
  basePath,
  page,
  pageSize,
  total,
  locale = 'ko',
}: Readonly<{
  basePath: string;
  /** 0부터 시작 */
  page: number;
  pageSize: number;
  total: number;
  locale?: ScreenLocale;
}>) {
  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
  if (totalPages <= 1) return null;
  const current = Math.min(Math.max(0, page), totalPages - 1);
  const start = Math.max(0, Math.min(current - 2, totalPages - 5));
  const numbers = Array.from(
    { length: Math.min(5, totalPages) },
    (_, i) => start + i,
  ).filter((n) => n < totalPages);
  const hrefFor = (target: number): string =>
    localizedScreenHref(
      withPublicPathSuffix(
        target === 0 ? basePath : `${basePath}?page=${target + 1}`,
      ),
      locale,
    );
  const linkClass =
    'text-muted-foreground hover:text-foreground inline-flex h-11 min-w-11 items-center justify-center px-3 text-[15px] tabular-nums transition-colors';
  return (
    <nav
      aria-label={screenText(locale, '목록 페이지', 'List pages')}
      className="mt-10 flex flex-wrap items-center justify-center gap-1"
    >
      {current > 0 ? (
        <Link href={hrefFor(current - 1)} className={linkClass} rel="prev">
          {screenText(locale, '이전', 'Previous')}
        </Link>
      ) : (
        <span aria-hidden="true" className={`${linkClass} opacity-40`}>
          {screenText(locale, '이전', 'Previous')}
        </span>
      )}
      {numbers.map((n) =>
        n === current ? (
          <span
            key={n}
            aria-current="page"
            className="text-foreground inline-flex h-11 min-w-11 items-center justify-center px-3 text-[15px] font-semibold tabular-nums shadow-[inset_0_-2px_0_hsl(var(--sunset-amber))]"
          >
            {n + 1}
          </span>
        ) : (
          <Link key={n} href={hrefFor(n)} className={linkClass}>
            {n + 1}
          </Link>
        ),
      )}
      {current < totalPages - 1 ? (
        <Link href={hrefFor(current + 1)} className={linkClass} rel="next">
          {screenText(locale, '다음', 'Next')}
        </Link>
      ) : (
        <span aria-hidden="true" className={`${linkClass} opacity-40`}>
          {screenText(locale, '다음', 'Next')}
        </span>
      )}
    </nav>
  );
}
