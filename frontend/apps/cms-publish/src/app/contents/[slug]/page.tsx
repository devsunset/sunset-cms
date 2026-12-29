import type { Metadata } from 'next';

import { ContentDetailPage } from '@/features/content/components/ContentDetailPage';
import { buildContentMetadata } from '@/features/content/lib/page-meta';
import { getContentBySlug } from '@/features/content/services/content';

export const revalidate = 180;

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { content } = await getContentBySlug(slug);
  if (!content) {
    return { title: '콘텐츠' };
  }
  return buildContentMetadata(content, slug);
}

export default function ContentSlugPage({
  params,
}: {
  readonly params: Promise<{ slug: string }>;
}) {
  return <ContentDetailPage params={params} />;
}
