import Link from 'next/link';

import {
  localeLabel,
  localizedHref,
  normalizeSiteLocale,
  pageStrings,
  type SiteLocale,
} from '@/features/site/lib/locale';

import { contentAlternates, contentLanguage } from '../lib/content-summary';

/**
 * 게시물 언어본 연결: metadata.page.i18n.alternate에 등록된 다른 언어본으로
 * 이동하는 링크. 현재 콘텐츠 언어(metadata.page.meta.language)는 현재
 * 항목으로 표시한다. 언어본이 없으면 아무것도 렌더하지 않는다.
 */
export function ContentLanguageLinks({
  metadata,
  locale = 'ko',
}: Readonly<{
  metadata: Record<string, unknown> | null | undefined;
  locale?: SiteLocale;
}>) {
  const alternates = contentAlternates(metadata);
  if (alternates.length === 0) return null;
  const current = contentLanguage(metadata);
  const labelOf = (hreflang: string) => {
    const locale = normalizeSiteLocale(hreflang);
    return locale ? localeLabel(locale) : hreflang.toUpperCase();
  };
  return (
    <nav
      aria-label={pageStrings(locale).otherLanguages}
      className="mb-4 flex flex-wrap items-center gap-2"
    >
      {current ? (
        <span
          aria-current="true"
          className="border-foreground bg-foreground text-background inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-semibold"
        >
          {labelOf(current)}
        </span>
      ) : null}
      {alternates
        .filter((alternate) => alternate.hreflang.split('-')[0] !== current)
        .map((alternate) => (
          <Link
            key={`${alternate.hreflang}-${alternate.href}`}
            href={
              normalizeSiteLocale(alternate.hreflang)
                ? localizedHref(
                    alternate.href,
                    normalizeSiteLocale(alternate.hreflang) as SiteLocale,
                  )
                : alternate.href
            }
            hrefLang={alternate.hreflang}
            className="border-border text-muted-foreground hover:border-foreground hover:text-foreground inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-semibold transition-colors"
          >
            {labelOf(alternate.hreflang)}
          </Link>
        ))}
    </nav>
  );
}
