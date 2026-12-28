'use client';

import { use } from 'react';

import {
  PreviewCenteredStatus,
  PreviewErrorStatus,
  PreviewViewportShell,
} from '@/features/content/content/components/PreviewViewportShell';
import {
  useContentPreviewDocumentTitle,
  useContentPreviewNotFoundToast,
} from '@/features/content/content/hooks/useContentPreviewPageEffects';
import { useContent } from '@/features/content/content/hooks/useContents';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';
import { codeLabel } from '@/shared/lib/status-labels';

import { ClientContentBlockRenderer, parseBlocksFromMetadata, sanitizeRichTextHtml } from '@sunset/cms-blocks';
import { formatDateTimeDisplay } from '@sunset/ui';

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
        <PreviewErrorStatus />
      </PreviewViewportShell>
    );
  }

  return (
    <PreviewViewportShell>
      <main className="min-h-screen bg-background">
        <article className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
          <div className="rounded-lg border border-border bg-card text-card-foreground">
            <header className="border-b border-border px-6 py-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                콘텐츠 미리보기
              </p>
              <h1 className="mt-1.5 break-keep text-[28px] font-bold leading-tight tracking-tight">
                {content.title}
              </h1>
              <p className="mt-2.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span className="inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-semibold text-foreground">
                  {codeLabel(content.status)}
                </span>
                <span>{formatDateTimeDisplay(content.createdAt)} 등록</span>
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
