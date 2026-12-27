'use client';

import { use } from 'react';

import {
  PreviewCenteredStatus,
  PreviewViewportShell,
} from '@/features/content/content/components/PreviewViewportShell';
import {
  useContentPreviewDocumentTitle,
  useContentPreviewNotFoundToast,
} from '@/features/content/content/hooks/useContentPreviewPageEffects';
import { useContent } from '@/features/content/content/hooks/useContents';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';

import { ClientContentBlockRenderer, parseBlocksFromMetadata, sanitizeRichTextHtml } from '@sunset/cms-blocks';

type ContentPreviewPageProps = Readonly<{
  params: Promise<{ id: string }>;
}>;

export default function ContentPreviewPage({ params }: ContentPreviewPageProps) {
  const { id: idStr } = use(params);
  const id = Number(idStr);
  const { data, isLoading, error } = useContent(id);
  const { push: toast } = useToast();

  const content = data?.success ? data.data : null;
  useToastQueryError(error, {
    title: '콘텐츠 미리보기를 불러오지 못했습니다',
    enabled: id > 0,
  });
  useContentPreviewNotFoundToast({
    isLoading,
    error,
    content,
    data,
    pushToast: toast,
  });
  useContentPreviewDocumentTitle(content, '콘텐츠 미리보기');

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
      <main className="min-h-screen bg-background">
        <article className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
          <div className="rounded-lg border border-border bg-card text-card-foreground">
            <header className="border-b border-border px-6 py-4">
              <h1 className="text-2xl font-semibold">{content.title}</h1>
              <p className="text-sm text-muted-foreground">
                {content.createdAt} &middot; {content.status}
              </p>
            </header>
            <div className="overflow-x-hidden px-6 py-4">
              <ClientContentBlockRenderer
                blocks={parseBlocksFromMetadata(content.metadata ?? null) ?? []}
                sanitizeHtml={sanitizeRichTextHtml}
              />
            </div>
          </div>
        </article>
      </main>
    </PreviewViewportShell>
  );
}
