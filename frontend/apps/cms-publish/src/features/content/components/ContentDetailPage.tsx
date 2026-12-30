import Link from 'next/link';

import {
  chromeStrings,
  localizedHref,
  pageStrings,
} from '@/features/site/lib/locale';
import { getSiteLocale } from '@/features/site/services/locale-server';

import { getContentBySlug, getPublishedContents } from '../services/content';
import { ArticleFooterNav } from './ArticleFooterNav';
import { ContentHitRecorder } from './ContentHitRecorder';
import { ContentJsonLd } from './ContentJsonLd';
import { ContentLanguageLinks } from './ContentLanguageLinks';

import { ContentArticleView } from '@sunset/cms-blocks';
import { withPublicPathSuffix } from '@sunset/cms-pages';

export async function ContentDetailPage({
  params,
}: {
  readonly params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const locale = await getSiteLocale();
  const strings = chromeStrings(locale);
  const page = pageStrings(locale);
  const { content, error } = await getContentBySlug(slug);

  if (!content) {
    return (
      <div className="py-12 text-center">
        {error && (
          <p className="border-destructive bg-destructive/5 text-destructive mb-4 border-l-2 px-3 py-2 text-left text-sm">
            {error}
          </p>
        )}
        <p className="text-muted-foreground mb-4 text-lg">
          {error ? undefined : page.contentNotFound}
        </p>
        <Link
          href={localizedHref(withPublicPathSuffix('/contents'), locale)}
          className="text-primary hover:underline"
        >
          {page.backToList}
        </Link>
      </div>
    );
  }

  // 전체 목록 기준 이전(더 오래된)·다음(더 최근) 글.
  const { contents: siblings } = await getPublishedContents(0, 50, locale);
  const index = siblings.findIndex(
    (item) =>
      item.id === content.id ||
      (item.slug != null && item.slug === content.slug),
  );
  const toNeighbor = (item: (typeof siblings)[number] | undefined) =>
    item?.slug
      ? {
          title: item.title,
          href: localizedHref(
            withPublicPathSuffix(`/contents/${encodeURIComponent(item.slug)}`),
            locale,
          ),
        }
      : null;
  const next = index >= 0 ? toNeighbor(siblings[index - 1]) : null;
  const prev = index >= 0 ? toNeighbor(siblings[index + 1]) : null;

  return (
    <>
      <ContentHitRecorder contentId={content.id} />
      <ContentJsonLd content={content} slug={slug} />
      <ContentArticleView
        variant="record"
        title={content.title}
        createdAt={content.publishedAt ?? content.createdAt}
        metadata={content.metadata}
        locale={locale}
        beforeCard={
          <>
            <ContentLanguageLinks metadata={content.metadata} locale={locale} />
            <nav
              aria-label={page.breadcrumb}
              className="mb-4 flex items-center gap-1.5 text-sm"
            >
              <Link
                href={localizedHref(withPublicPathSuffix('/contents'), locale)}
                className="text-primary inline-flex min-h-11 shrink-0 items-center font-medium underline-offset-4 hover:underline"
              >
                {strings.allContents}
              </Link>
              <span aria-hidden="true" className="text-muted-foreground">
                /
              </span>
              <span
                aria-current="page"
                className="text-muted-foreground min-w-0 truncate"
                title={content.title}
              >
                {content.title}
              </span>
            </nav>
          </>
        }
        afterCard={
          <ArticleFooterNav
            listHref={localizedHref(withPublicPathSuffix('/contents'), locale)}
            listLabel={page.backToList}
            prev={prev}
            next={next}
            title={content.title}
            locale={locale}
          />
        }
      />
    </>
  );
}
