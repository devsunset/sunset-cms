import Link from 'next/link';

import {
  chromeStrings,
  localizedHref,
  pageStrings,
} from '@/features/site/lib/locale';
import { getSiteLocale } from '@/features/site/services/locale-server';

import {
  contentCategory,
  contentOgImage,
  contentSummary,
  formatPublicDate,
} from '../lib/content-summary';
import { getLatestContents } from '../services/content';

import {
  buildPublishedContentListHref,
  withPublicPathSuffix,
} from '@sunset/cms-pages';

/** 기본 홈(목록형): 큰 타이포 히어로 + 최신 콘텐츠 기사 행. */
export async function HomePage() {
  const locale = await getSiteLocale();
  const strings = pageStrings(locale);
  const chrome = chromeStrings(locale);
  const { contents, error } = await getLatestContents(6, locale);
  const hasContents = contents.length > 0;
  const showEmpty = !error && !hasContents;

  return (
    <div className="sunset-screen-home space-y-16">
      <section className="sunset-region-hero pt-4 sm:pt-10">
        <p className="text-primary text-xs font-semibold tracking-[0.14em] uppercase">
          Content Operations Platform
        </p>
        <h1 className="text-foreground mt-4 text-5xl leading-[1.02] font-semibold tracking-tight break-keep sm:text-8xl">
          SUNSET CMS
        </h1>
        <p className="text-muted-foreground mt-6 max-w-2xl text-lg leading-relaxed break-keep">
          {strings.homeIntro}
        </p>
        <div className="mt-8 flex">
          <Link
            href={localizedHref(withPublicPathSuffix('/search'), locale)}
            className="bg-foreground text-background hover:bg-primary hover:text-primary-foreground inline-flex h-12 items-center justify-center rounded-full px-7 text-[15px] font-medium transition-colors"
          >
            {chrome.searchButton}
          </Link>
        </div>
      </section>

      <section>
        <div className="border-border mb-2 flex items-end justify-between gap-4 border-b pb-5">
          <h2 className="text-foreground text-3xl font-semibold tracking-tight sm:text-4xl">
            {strings.latestContents}
          </h2>
          <Link
            href={localizedHref(withPublicPathSuffix('/contents'), locale)}
            className="text-primary inline-flex min-h-11 shrink-0 items-center text-sm font-medium underline-offset-4 hover:underline"
          >
            {strings.viewAll}
          </Link>
        </div>

        {error && (
          <p className="border-destructive bg-destructive/5 text-destructive mt-4 border-l-2 px-4 py-3 text-sm">
            {error}
          </p>
        )}

        {hasContents && (
          <div>
            {contents.map((c) => {
              const summary = contentSummary(c.metadata);
              const category = contentCategory(c.metadata);
              const ogImage = contentOgImage(c.metadata);
              const date = formatPublicDate(c.publishedAt ?? c.createdAt);
              return (
                <Link
                  key={c.id}
                  href={localizedHref(buildPublishedContentListHref(c), locale)}
                  className="group border-border flex items-start gap-5 border-b py-6 sm:gap-8"
                >
                  <span className="min-w-0 flex-1">
                    {category ? (
                      <span className="text-primary text-xs font-semibold tracking-[0.14em] uppercase">
                        {category}
                      </span>
                    ) : null}
                    <span
                      className="text-foreground mt-1.5 line-clamp-2 block text-xl leading-snug font-semibold tracking-tight break-keep group-hover:underline group-hover:underline-offset-4 sm:text-2xl"
                      title={c.title}
                    >
                      {c.title}
                    </span>
                    {summary ? (
                      <span className="text-muted-foreground mt-2 line-clamp-2 block max-w-3xl text-sm leading-relaxed break-keep sm:text-base">
                        {summary}
                      </span>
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
              );
            })}
          </div>
        )}

        {showEmpty && (
          <p className="border-border text-muted-foreground border-b px-6 py-16 text-center">
            {strings.noContents}
          </p>
        )}
      </section>
    </div>
  );
}
