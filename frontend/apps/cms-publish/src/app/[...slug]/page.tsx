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
  if (resolved == null || error) {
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

  return (
    <>
      <ContentHitRecorder contentId={content.id} />
      <ContentJsonLd
        content={content}
        slug={content.slug?.trim() ? content.slug : path.replace(/^\//, '')}
        publicPath={path}
      />
      <ContentArticleView
        variant="record"
        title={content.title}
        createdAt={content.createdAt}
        status={content.status ?? ''}
        metadata={content.metadata}
        beforeCard={
          <Link
            href={withPublicPathSuffix('/contents')}
            className="mb-4 inline-block text-sm text-primary hover:underline"
          >
            &larr; 목록으로
          </Link>
        }
      />
    </>
  );
}
