import Link from 'next/link';

import { getContentBySlug } from '../services/content';
import ContentHitRecorder from './ContentHitRecorder';
import { ContentJsonLd } from './ContentJsonLd';

import { ContentArticleView } from '@sunset/cms-blocks';
import { withPublicPathSuffix } from '@sunset/cms-pages';

export default async function ContentDetailPage({
  params,
}: {
  readonly params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { content, error } = await getContentBySlug(slug);

  if (!content) {
    return (
      <div className="py-12 text-center">
        {error && (
          <p className="mb-4 rounded-md bg-destructive/10 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <p className="mb-4 text-lg text-muted-foreground">
          {error ? undefined : '콘텐츠를 찾을 수 없습니다.'}
        </p>
        <Link href="/contents" className="text-primary hover:underline">
          목록으로 돌아가기
        </Link>
      </div>
    );
  }

  return (
    <>
      <ContentHitRecorder contentId={content.id} />
      <ContentJsonLd content={content} slug={slug} />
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
