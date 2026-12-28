import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import AppScreenPage from '@/features/content/components/AppScreenPage';
import ContentHitRecorder from '@/features/content/components/ContentHitRecorder';
import { ContentJsonLd } from '@/features/content/components/ContentJsonLd';
import { buildContentMetadata } from '@/features/content/lib/page-meta';
import {
  getPublishedContentsByPathPrefix,
  resolvePublishedPath,
} from '@/features/content/services/content';

import { ContentArticleView } from '@sunset/cms-blocks';
import {
  type DefaultContentItem,
  isPathPrefixAppScreenKey,
  renderPathPrefixNodeScreen,
  withPublicPathSuffix,
} from '@sunset/cms-pages';

export const revalidate = 120;

export async function generateMetadata({
  params,
}: Readonly<{ params: Promise<{ slug: string[] }> }>): Promise<Metadata> {
  const { slug } = await params;
  const path = `/${slug.join('/')}`;
  const { resolved, error } = await resolvePublishedPath(path);
  if (resolved == null || error) {
    return { title: 'Sunset CMS' };
  }
  if (resolved.bindingType === 'EXTERNAL_URL') {
    return { title: resolved.nodeName?.trim() ? resolved.nodeName : '이동' };
  }
  if (
    resolved.nodeRole === 'LEAF_MODULE'
    && resolved.bindingType === 'APP_SCREEN'
    && isPathPrefixAppScreenKey(resolved.bindingRef)
  ) {
    return { title: resolved.nodeName?.trim() ? resolved.nodeName : '목록' };
  }
  if (resolved.bindingType === 'APP_SCREEN') {
    return { title: resolved.nodeName?.trim() ? resolved.nodeName : '화면' };
  }
  const content = resolved.content;
  if (!content) {
    return { title: 'Sunset CMS' };
  }
  const slugKey = content.slug?.trim() ? content.slug : path.replace(/^\//, '');
  return buildContentMetadata(content, slugKey, { publicPath: path });
}

export default async function ResolvedPathPage({
  params,
}: Readonly<{ params: Promise<{ slug: string[] }> }>) {
  const { slug } = await params;
  const path = `/${slug.join('/')}`;
  const { resolved, error } = await resolvePublishedPath(path);
  if (error) {
    // 백엔드 장애를 404로 위장하지 않는다 (기동 직후 원인 파악 가능하게).
    return (
      <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="break-keep text-3xl font-extrabold tracking-tight">일시적인 오류가 발생했습니다</h1>
        <p className="mt-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
        <Link href="/" className="mt-6 inline-block text-primary hover:underline">
          홈으로 이동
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

  const pathPrefixScreenRef = resolved.bindingRef;
  if (
    resolved.nodeRole === 'LEAF_MODULE'
    && resolved.bindingType === 'APP_SCREEN'
    && isPathPrefixAppScreenKey(pathPrefixScreenRef)
  ) {
    const { contents, total, error: listError } = await getPublishedContentsByPathPrefix(path, 0, 30);
    return renderPathPrefixNodeScreen(pathPrefixScreenRef, {
      path,
      nodeName: resolved.nodeName,
      total,
      listError: listError ?? undefined,
      contents: contents as DefaultContentItem[],
    });
  }

  if (resolved.bindingType === 'APP_SCREEN') {
    return (
      <AppScreenPage
        screenKey={resolved.bindingRef ?? 'UNKNOWN_SCREEN'}
        bindingParams={resolved.bindingParams}
      />
    );
  }

  const content = resolved.content;
  if (!content) {
    notFound();
  }

  // 사이트 경로로 직접 열린 페이지다. 콘텐츠 상세(/contents/[slug])와 구분해
  // 작성일·상태 메타 없이 표시하고, 복귀 링크는 전체 목록이 아닌 상위 경로로 보낸다.
  const parentPath = slug.length > 1 ? `/${slug.slice(0, -1).join('/')}` : '/';
  const parentLabel = slug.length > 1 ? '상위 목록으로' : '홈으로';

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
        metadata={content.metadata}
        beforeCard={
          <nav aria-label="현재 위치" className="mx-auto mb-4 flex w-full max-w-4xl items-center gap-1.5 text-sm">
            <Link
              href={withPublicPathSuffix(parentPath)}
              className="shrink-0 text-primary hover:underline"
            >
              &larr; {parentLabel}
            </Link>
            <span aria-hidden="true" className="text-muted-foreground">
              /
            </span>
            <span
              aria-current="page"
              className="min-w-0 truncate font-medium"
              title={resolved.nodeName?.trim() ? resolved.nodeName : content.title}
            >
              {resolved.nodeName?.trim() ? resolved.nodeName : content.title}
            </span>
          </nav>
        }
      />
    </>
  );
}
