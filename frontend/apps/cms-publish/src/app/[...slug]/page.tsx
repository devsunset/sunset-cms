import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { AppScreenPage } from '@/features/content/components/AppScreenPage';
import { ArticleFooterNav } from '@/features/content/components/ArticleFooterNav';
import { ContentHitRecorder } from '@/features/content/components/ContentHitRecorder';
import { ContentJsonLd } from '@/features/content/components/ContentJsonLd';
import {
  contentCategory,
  contentOgImage,
  contentSummary,
} from '@/features/content/lib/content-summary';
import { buildContentMetadata } from '@/features/content/lib/page-meta';
import {
  getPublishedContentsByPathPrefix,
  resolvePublishedPath,
} from '@/features/content/services/content';
import {
  localizedHref,
  pageStrings,
  type SiteLocale,
} from '@/features/site/lib/locale';
import { getSiteLocale } from '@/features/site/services/locale-server';

import { ContentArticleView } from '@sunset/cms-blocks';
import {
  buildPublishedContentListHref,
  type DefaultContentItem,
  isPathPrefixAppScreenKey,
  parseBindingParams,
  renderPathPrefixNodeScreen,
  withPublicPathSuffix,
} from '@sunset/cms-pages';

export const revalidate = 120;

function localizedNodeName(
  resolved: {
    nodeName?: string | null;
    nodeNameI18n?: Record<string, unknown> | null;
  },
  locale: SiteLocale,
): string | null {
  const raw =
    resolved.nodeNameI18n && Object.hasOwn(resolved.nodeNameI18n, locale)
      ? Reflect.get(resolved.nodeNameI18n, locale)
      : null;
  return typeof raw === 'string' && raw.trim()
    ? raw.trim()
    : (resolved.nodeName ?? null);
}

export async function generateMetadata({
  params,
}: Readonly<{ params: Promise<{ slug: string[] }> }>): Promise<Metadata> {
  const { slug } = await params;
  const path = `/${slug.join('/')}`;
  const { resolved, error } = await resolvePublishedPath(path);
  if (resolved == null || error) {
    return { title: 'SUNSET CMS' };
  }
  if (resolved.bindingType === 'EXTERNAL_URL') {
    return { title: resolved.nodeName?.trim() ? resolved.nodeName : '이동' };
  }
  if (
    resolved.bindingType === 'APP_SCREEN' &&
    isPathPrefixAppScreenKey(resolved.bindingRef)
  ) {
    return { title: resolved.nodeName?.trim() ? resolved.nodeName : '목록' };
  }
  if (resolved.bindingType === 'APP_SCREEN') {
    return { title: resolved.nodeName?.trim() ? resolved.nodeName : '화면' };
  }
  const content = resolved.content;
  if (!content) {
    return { title: 'SUNSET CMS' };
  }
  const slugKey = content.slug?.trim() ? content.slug : path.replace(/^\//, '');
  return buildContentMetadata(content, slugKey, { publicPath: path });
}

export default async function ResolvedPathPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ slug: string[] }>;
  searchParams: Promise<{ page?: string }>;
}>) {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;
  const page = Math.max(0, (Number.parseInt(pageParam ?? '1', 10) || 1) - 1);
  const path = `/${slug.join('/')}`;
  const locale = await getSiteLocale();
  const pageText = pageStrings(locale);
  const { resolved, error } = await resolvePublishedPath(path);
  if (error) {
    // 백엔드 장애를 404로 위장하지 않는다 (기동 직후 원인 파악 가능하게).
    return (
      <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight break-keep">
          {locale === 'en'
            ? 'A temporary error occurred'
            : '일시적인 오류가 발생했습니다'}
        </h1>
        <p className="border-destructive bg-destructive/5 text-destructive mt-3 border-l-2 px-3 py-2 text-sm">
          {error}
        </p>
        <Link
          href={localizedHref('/', locale)}
          className="text-primary mt-6 inline-block hover:underline"
        >
          {locale === 'en' ? 'Go to home' : '홈으로 이동'}
        </Link>
      </section>
    );
  }
  if (resolved == null) {
    notFound();
  }

  if (resolved.bindingType === 'EXTERNAL_URL' && resolved.bindingRef) {
    redirect(resolved.bindingRef);
  }

  const pathPrefixScreenRef =
    resolved.bindingType === 'NONE' && resolved.nodeRole === 'FOLDER'
      ? 'SECTION_HUB'
      : resolved.bindingRef;
  // 목록·섹션 템플릿은 LEAF_MODULE뿐 아니라 FOLDER 섹션 노드에서도 동작한다.
  // 바인딩 없는 FOLDER도 섹션 허브로 렌더해 메뉴 클릭이 404가 되지 않게 한다.
  if (
    (resolved.bindingType === 'APP_SCREEN' ||
      (resolved.bindingType === 'NONE' && resolved.nodeRole === 'FOLDER')) &&
    isPathPrefixAppScreenKey(pathPrefixScreenRef)
  ) {
    const pageSize = parseBindingParams(resolved.bindingParams).pageSize ?? 20;
    const {
      contents,
      total,
      error: listError,
    } = await getPublishedContentsByPathPrefix(path, page, pageSize, locale);
    return renderPathPrefixNodeScreen(pathPrefixScreenRef, {
      path,
      nodeName: resolved.nodeName,
      localizedNodeName: localizedNodeName(resolved, locale),
      locale,
      total,
      page,
      pageSize,
      bindingParams: resolved.bindingParams,
      listError: listError ?? undefined,
      contents: contents.map((item): DefaultContentItem => ({
        id: item.id,
        title: item.title,
        slug: item.slug,
        siteNodePath: item.siteNodePath,
        createdAt: item.createdAt,
        publishedAt: item.publishedAt,
        summary: contentSummary(item.metadata),
        category: contentCategory(item.metadata),
        ogImage: contentOgImage(item.metadata),
      })),
    });
  }

  if (resolved.bindingType === 'APP_SCREEN') {
    return (
      <AppScreenPage
        screenKey={resolved.bindingRef ?? 'UNKNOWN_SCREEN'}
        bindingParams={resolved.bindingParams}
        locale={locale}
      />
    );
  }

  const content = resolved.content;
  if (!content) {
    notFound();
  }

  // 사이트 경로로 직접 열린 페이지다. 게시일은 표시하되 게시 상태 칩은
  // 노출하지 않고, 복귀·이전/다음 글은 상위 목록 기준으로 연결한다.
  const parentPath = slug.length > 1 ? `/${slug.slice(0, -1).join('/')}` : '/';
  const homeLabel = locale === 'en' ? 'Home' : '홈으로';
  const parentLabel = slug.length > 1 ? pageText.backToList : homeLabel;

  // 같은 상위 목록의 형제 글에서 이전(더 오래된)·다음(더 최근) 글을 찾는다.
  let prev: { title: string; href: string } | null = null;
  let next: { title: string; href: string } | null = null;
  if (slug.length > 1) {
    const { contents: siblings } = await getPublishedContentsByPathPrefix(
      parentPath,
      0,
      30,
      locale,
    );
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
              buildPublishedContentListHref({
                ...item,
                siteNodePath: item.siteNodePath ?? parentPath,
              }),
              locale,
            ),
          }
        : null;
    if (index >= 0) {
      next = toNeighbor(siblings[index - 1]);
      prev = toNeighbor(siblings[index + 1]);
    }
  }

  return (
    <>
      <ContentHitRecorder contentId={content.id} />
      <ContentJsonLd
        content={content}
        slug={content.slug?.trim() ? content.slug : path.replace(/^\//, '')}
        publicPath={path}
      />
      <ContentArticleView
        variant="page"
        title={content.title}
        publishedAt={content.publishedAt ?? content.createdAt}
        metadata={content.metadata}
        locale={locale}
        afterCard={
          <ArticleFooterNav
            listHref={localizedHref(withPublicPathSuffix(parentPath), locale)}
            listLabel={
              slug.length > 1 ? pageText.backToList : pageText.backToHome
            }
            locale={locale}
            prev={prev}
            next={next}
            title={content.title}
          />
        }
        beforeCard={
          <nav
            aria-label={pageText.breadcrumb}
            className="mb-4 flex items-center gap-1.5 text-sm"
          >
            <Link
              href={localizedHref(withPublicPathSuffix(parentPath), locale)}
              className="text-primary inline-flex min-h-11 shrink-0 items-center font-medium underline-offset-4 hover:underline"
            >
              {parentLabel}
            </Link>
            <span aria-hidden="true" className="text-muted-foreground">
              /
            </span>
            <span
              aria-current="page"
              className="text-muted-foreground min-w-0 truncate"
              title={
                localizedNodeName(resolved, locale)?.trim() || content.title
              }
            >
              {localizedNodeName(resolved, locale)?.trim() || content.title}
            </span>
          </nav>
        }
      />
    </>
  );
}
