'use client';

import { use } from 'react';

import {
  PreviewCenteredStatus,
  PreviewContentLayout,
  PreviewViewportShell,
} from '@/features/content/content/components/PreviewViewportShell';
import {
  useContentPreviewDocumentTitle,
  useContentPreviewNotFoundToast,
} from '@/features/content/content/hooks/useContentPreviewPageEffects';
import { useContentLiveById } from '@/features/content/content/hooks/useContents';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';

import { ClientContentBlockRenderer, parseBlocksFromMetadata, sanitizeRichTextHtml } from '@sunset/cms-blocks';

type ContentLiveMasterPreviewPageProps = Readonly<{
  params: Promise<{ id: string }>;
}>;

/**
 * 콘텐츠 마스터(cms_content)만 id로 미리보기. 발행 상태가 미발행이어도 동일.
 * (슬러그 없이 목록에서 열 때 사용)
 */
export default function ContentLiveMasterPreviewPage({ params }: ContentLiveMasterPreviewPageProps) {
  const { id: idStr } = use(params);
  const id = Number(idStr);
  const validId = Number.isFinite(id) && id > 0 ? id : 0;

  const { data, isLoading, error } = useContentLiveById(validId);
  const { push: toast } = useToast();

  const content = data?.success ? data.data : null;
  useToastQueryError(error, {
    title: '콘텐츠 미리보기(마스터)를 불러오지 못했습니다',
    enabled: validId > 0,
  });
  useContentPreviewNotFoundToast({
    isLoading,
    error,
    content,
    data,
    pushToast: toast,
  });
  useContentPreviewDocumentTitle(content, '콘텐츠 미리보기');

  if (validId <= 0) {
    return (
      <PreviewViewportShell>
        <PreviewCenteredStatus>유효하지 않은 콘텐츠입니다.</PreviewCenteredStatus>
      </PreviewViewportShell>
    );
  }

  if (isLoading) {
    return (
      <PreviewViewportShell>
        <PreviewCenteredStatus aria-busy>미리보기 데이터를 불러오는 중입니다.</PreviewCenteredStatus>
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
