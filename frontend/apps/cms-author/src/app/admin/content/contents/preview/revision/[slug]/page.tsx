'use client';

import { use, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';

import {
  PreviewCenteredStatus,
  PreviewContentLayout,
  PreviewViewportShell,
} from '@/features/content/content/components/PreviewViewportShell';
import {
  useContentPreviewDocumentTitle,
  useContentPreviewNotFoundToast,
} from '@/features/content/content/hooks/useContentPreviewPageEffects';
import { useContentRevisionBySlug } from '@/features/content/content/hooks/useContents';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';

import { ClientContentBlockRenderer, parseBlocksFromMetadata, sanitizeRichTextHtml } from '@sunset/cms-blocks';

type PopupContentPreviewPageProps = Readonly<{
  params: Promise<{ slug: string }>;
}>;

export default function PopupContentRevisionPreviewPage({ params }: PopupContentPreviewPageProps) {
  const router = useRouter();
  const { slug: slugRaw } = use(params);
  const slug = decodeURIComponent(slugRaw);
  const isNumericContentId = useMemo(() => /^\d+$/.test(slug.trim()), [slug]);

  useEffect(() => {
    if (isNumericContentId) {
      router.replace(`/admin/content/contents/preview/revision-master/${slug.trim()}`);
    }
  }, [isNumericContentId, router, slug]);

  const { data, isLoading, error } = useContentRevisionBySlug(slug, {
    enabled: !isNumericContentId,
  });
  const { push: toast } = useToast();

  const content = data?.success ? data.data : null;
  useToastQueryError(error, {
    title: '작업본(리비전) 미리보기를 불러오지 못했습니다',
    enabled: slug.trim().length > 0 && !isNumericContentId,
  });
  useContentPreviewNotFoundToast({
    isLoading,
    error,
    content,
    data,
    pushToast: toast,
  });
  useContentPreviewDocumentTitle(content, '작업본 미리보기');

  if (isNumericContentId) {
    return (
      <PreviewViewportShell>
        <PreviewCenteredStatus aria-busy>미리보기로 이동하는 중입니다.</PreviewCenteredStatus>
      </PreviewViewportShell>
    );
  }

  if (isLoading) {
    return (
      <PreviewViewportShell>
        <PreviewCenteredStatus aria-busy>
          미리보기 데이터를 불러오는 중입니다.
        </PreviewCenteredStatus>
      </PreviewViewportShell>
    );
  }
  if (error != null || content == null) {
    return (
      <PreviewViewportShell>
        <PreviewCenteredStatus>콘텐츠 미리보기를 표시할 수 없습니다.</PreviewCenteredStatus>
      </PreviewViewportShell>
    );
  }

  return (
    <PreviewViewportShell>
      <PreviewContentLayout>
        <ClientContentBlockRenderer
          blocks={parseBlocksFromMetadata(content.metadata ?? {}) ?? []}
          sanitizeHtml={sanitizeRichTextHtml}
        />
      </PreviewContentLayout>
    </PreviewViewportShell>
  );
}

