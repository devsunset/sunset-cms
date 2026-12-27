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
import { useContentRevisionById } from '@/features/content/content/hooks/useContents';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';

import { ClientContentBlockRenderer, parseBlocksFromMetadata, sanitizeRichTextHtml } from '@sunset/cms-blocks';

type ContentRevisionMasterPreviewPageProps = Readonly<{
  params: Promise<{ id: string }>;
}>;

/**
 * 활성 작업 리비전(cms_content_revision)만 id로 미리보기. 슬러그 없이 열 때 사용.
 * (`/preview/revision/{slug}`는 슬러그 전용 — 숫자만 넣으면 슬러그 조회로 실패할 수 있음)
 */
export default function ContentRevisionMasterPreviewPage({ params }: ContentRevisionMasterPreviewPageProps) {
  const { id: idStr } = use(params);
  const id = Number(idStr);
  const validId = Number.isFinite(id) && id > 0 ? id : 0;

  const { data, isLoading, error } = useContentRevisionById(validId);
  const { push: toast } = useToast();

  const content = data?.success ? data.data : null;
  useToastQueryError(error, {
    title: '작업본(리비전) 미리보기를 불러오지 못했습니다',
    enabled: validId > 0,
  });
  useContentPreviewNotFoundToast({
    isLoading,
    error,
    content,
    data,
    pushToast: toast,
  });
  useContentPreviewDocumentTitle(content, '작업본 미리보기');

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
