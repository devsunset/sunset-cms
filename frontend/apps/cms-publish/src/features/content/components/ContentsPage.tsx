import Link from 'next/link';

import {
  chromeStrings,
  localizedHref,
  pageStrings,
} from '@/features/site/lib/locale';
import { getSiteLocale } from '@/features/site/services/locale-server';

import {
  contentCategory,
  contentLanguage,
  contentOgImage,
  contentSummary,
  formatPublicDate,
} from '../lib/content-summary';
import { getPublishedContents } from '../services/content';

import {
  buildPublishedContentListHref,
  ListPagination,
  withPublicPathSuffix,
} from '@sunset/cms-pages';

/**
 * 전체 콘텐츠: 공통 기사 행 목록.
 * 킥커·제목·요약·날짜 순으로 읽히고, ogImage가 있을 때만 썸네일을 붙인다.
 * 카테고리는 칩이 아니라 텍스트 탭으로 표시한다.
 */
const PAGE_SIZE = 20;

export async function ContentsPage({
  searchParams,
}: Readonly<{ searchParams?: Promise<{ page?: string }> }> = {}) {
  const { page: pageParam } = (await searchParams) ?? {};
  const page = Math.max(0, (Number.parseInt(pageParam ?? '1', 10) || 1) - 1);
  const locale = await getSiteLocale();
  const strings = pageStrings(locale);
  const chrome = chromeStrings(locale);
  const { contents, total, error } = await getPublishedContents(
    page,
    PAGE_SIZE,
    locale,
  );
  const hasContents = contents.length > 0;
  const showEmpty = !error && !hasContents;
  const categories = [
    ...new Set(
      contents
        .map((content) => contentCategory(content.metadata))
        .filter((category) => category.length > 0),
    ),
  ];

  return (
    <div>
      <header className="pt-2 sm:pt-4">
        <nav
          aria-label={strings.breadcrumb}
          className="text-muted-foreground flex items-center gap-1.5 text-sm"
        >
          <Link
            href={localizedHref('/', locale)}
            className="hover:text-foreground inline-flex min-h-11 shrink-0 items-center transition-colors"
          >
            {chrome.home}
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="text-foreground font-medium">
            {chrome.allContents}
          </span>
        </nav>
        <h1 className="text-foreground mt-2 text-3xl font-semibold tracking-tight break-keep sm:text-4xl">
          {chrome.allContents}
        </h1>
        <p className="text-muted-foreground mt-3 max-w-2xl text-base leading-relaxed break-keep">
          {strings.contentsIntro}
        </p>
      </header>

      {error && (
        <p className="border-destructive bg-destructive/5 text-destructive mt-8 border-l-2 px-4 py-3 text-sm">
          {error}
        </p>
      )}

      {hasContents && (
        <>
          <nav
            aria-label={strings.categoryNav}
            className="border-border mt-8 flex flex-nowrap gap-x-6 overflow-x-auto border-b"
          >
            <span
              aria-current="page"
              className="text-foreground -mb-px inline-flex min-h-11 shrink-0 items-center border-b-2 border-[hsl(var(--sunset-amber))] text-[15px] font-semibold whitespace-nowrap"
            >
              {strings.totalCount(total)}
            </span>
            {categories.map((category) => (
              <Link
                key={category}
                href={localizedHref(
                  withPublicPathSuffix(
                    `/search?q=${encodeURIComponent(category)}`,
                  ),
                  locale,
                )}
                className="text-muted-foreground hover:text-foreground inline-flex min-h-11 shrink-0 items-center text-[15px] whitespace-nowrap transition-colors"
              >
                {category}
              </Link>
            ))}
          </nav>
          <ol>
            {contents.map((content) => {
              const href = localizedHref(
                buildPublishedContentListHref(content),
                locale,
              );
              const summary = contentSummary(content.metadata);
              const category = contentCategory(content.metadata);
              const language = contentLanguage(content.metadata);
              const ogImage = contentOgImage(content.metadata);
              const date = formatPublicDate(
                content.publishedAt ?? content.createdAt,
              );
              return (
                <li key={content.id} className="border-border border-b">
                  <Link
                    href={href}
                    className="group flex items-start gap-5 py-6 sm:gap-8"
                  >
                    <span className="min-w-0 flex-1">
                      {category || language ? (
                        <span className="flex items-center gap-2">
                          {category ? (
                            <span className="text-primary text-xs font-semibold tracking-[0.14em] uppercase">
                              {category}
                            </span>
                          ) : null}
                          {language ? (
                            <span className="border-border text-muted-foreground inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase">
                              {language}
                            </span>
                          ) : null}
                        </span>
                      ) : null}
                      <h2
                        className="text-foreground mt-1.5 line-clamp-2 text-xl leading-snug font-semibold tracking-tight break-keep group-hover:underline group-hover:underline-offset-4 sm:text-2xl"
                        title={content.title}
                      >
                        {content.title}
                      </h2>
                      {summary ? (
                        <p
                          className="text-muted-foreground mt-2 line-clamp-2 max-w-3xl text-sm leading-relaxed break-keep sm:text-base"
                          title={summary}
                        >
                          {summary}
                        </p>
                      ) : null}
                      {date ? (
                        <span className="text-muted-foreground mt-3 block text-xs tabular-nums">
                          {date}
                        </span>
                      ) : null}
                    </span>
                    {ogImage ? (
                      // ogImage는 운영자 지정 주소라 next/image 도메인 제한을 받지 않는다.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={ogImage}
                        alt=""
                        loading="lazy"
                        className="aspect-[4/3] w-24 shrink-0 rounded-lg object-cover sm:w-40"
                      />
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ol>
          <ListPagination
            basePath={localizedHref('/contents', locale)}
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
          />
        </>
      )}

      {showEmpty && (
        <p className="border-border text-muted-foreground mt-10 border-b px-6 py-16 text-center">
          {strings.noContents}
        </p>
      )}
    </div>
  );
}
