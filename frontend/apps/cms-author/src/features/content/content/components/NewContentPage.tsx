'use client';

import { useCallback, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

import { ContentForm } from '@/features/content/content/components/ContentForm';
import {
  fromDatetimeLocalValue,
  validateExpiresValue,
} from '@/features/content/content/lib/content-lifecycle';
import { createContent } from '@/features/content/content/services/content';
import { buildMetadataFromForm } from '@/features/content/content/services/content-form';
import { ContentStudioWorkspace } from '@/features/content/studio/components/ContentStudioWorkspace';
import {
  parseCanvasBlocksExcludingStudio,
} from '@/features/content/studio/lib/map-studio-to-content-blocks';
import { ContentTypesPicker } from '@/features/content/types/components/ContentTypesPicker';
import { newContentStudioHistoryKey } from '@/features/content/types/lib/new-content-studio-key';
import type { ContentFormValues } from '@/features/content/types/types/content';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconPlus } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';
import { runWithGlobalLoading } from '@/shared/lib/global-loading-store';
import { useTransitionGlobalLoading } from '@/shared/lib/use-transition-global-loading';

import {
  type AnyContentBlock as ContentBlock,
  type StudioBlock,
  studioBlocksToContentBlocksForPreview,
  withStudioBlocksInMetadata,
} from '@sunset/cms-blocks';
import { Button } from '@sunset/ui';
import { useQueryClient } from '@tanstack/react-query';

export function NewContentPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isPending, startTransition] = useTransition();
  const { push: toast } = useToast();
  const { session: rbacSession } = useRbacSession();
  const canCreate = canPermission(rbacSession, 'CONTENT', 'CREATE');
  useTransitionGlobalLoading(isPending);
  const [studioBlocks, setStudioBlocks] = useState<StudioBlock[]>([]);
  const layoutToolbarRef = useRef<{ openProperties: () => void; openPreview: () => void } | null>(null);
  const [contentTypeIdForCreate, setContentTypeIdForCreate] = useState<number | null>(null);

  const onContentTypeIdChange = useCallback((id: number | null) => {
    setContentTypeIdForCreate(id);
  }, []);

  const getSubmitBlocks = useCallback(
    () => studioBlocksToContentBlocksForPreview(studioBlocks),
    [studioBlocks],
  );
  const getPreviewBlocks = useCallback(
    () => studioBlocksToContentBlocksForPreview(studioBlocks),
    [studioBlocks],
  );

  const studioHistoryKey = newContentStudioHistoryKey(contentTypeIdForCreate);

  const onSubmit = async (values: ContentFormValues, _blocks: ContentBlock[]) => {
    const expiresError = validateExpiresValue(values.expiresAt ?? '', null);
    if (expiresError != null) {
      toast({ title: expiresError, variant: 'warning' });
      return;
    }
    if (!(await confirmAction(`새 콘텐츠를 생성하시겠습니까?\n제목: ${values.title}`))) {
      return;
    }
    startTransition(async () => {
      const canvasBlocks = parseCanvasBlocksExcludingStudio(null);
      const built = buildMetadataFromForm(values, canvasBlocks, null);
      if (!built.ok) {
        toast({ title: built.message, variant: 'warning' });
        return;
      }
      const nextMetadata = withStudioBlocksInMetadata(built.metadata, studioBlocks);
      const result = await runWithGlobalLoading(() =>
        createContent({
          title: values.title,
          slug: values.slug?.trim() || null,
          metadata: nextMetadata,
          siteNodeId: values.siteNodeId ?? null,
          contentTypeId: contentTypeIdForCreate,
          expiresAt: fromDatetimeLocalValue(values.expiresAt ?? ''),
        }),
      );
      if (!result.success) {
        const code = result.code ?? '';
        let variant: 'warning' | 'destructive' = 'destructive';
        if (code === 'NETWORK_ERROR' || code === 'CLIENT_ERROR') {
          variant = 'warning';
        }
        toast({
          title: '콘텐츠 생성 실패',
          description: result.message ?? '요청 처리 중 오류가 발생했습니다.',
          variant,
        });
        return;
      }
      toast({ title: '콘텐츠가 생성되었습니다.', variant: 'success' });
      const createdId = result.data?.id;
      await queryClient.invalidateQueries({ queryKey: ['author-contents'] });
      if (createdId == null) {
        router.push('/admin/content/contents');
        router.refresh();
        return;
      }
      await queryClient.invalidateQueries({
        queryKey: ['author-content', createdId],
      });
      router.push(`/admin/content/contents/studio/${createdId}`);
      router.refresh();
    });
  };

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3">
      <ContentTypesPicker
        studioBlocks={studioBlocks}
        setStudioBlocks={setStudioBlocks}
        onContentTypeIdChange={onContentTypeIdChange}
      />

      <ContentForm
        contentId={null}
        onSubmit={onSubmit}
        submitLabel="작성"
        loading={isPending}
        layoutHeaderToolbarRef={layoutToolbarRef}
        hideReplacementFooter
        editorReplacement={
          <ContentStudioWorkspace
            contentStudioHistoryKey={studioHistoryKey}
            blocks={studioBlocks}
            setBlocks={setStudioBlocks}
            onTemplateContentTypeApplied={setContentTypeIdForCreate}
            canvasFooterActions={
              canCreate ? (
                <Button
                  type="submit"
                  className="h-9 shrink-0"
                  disabled={isPending}
                  data-testid="content-form-submit"
                  title="작성"
                >
                  {isPending ? (
                    '처리 중...'
                  ) : (
                    <>
                      <IconPlus className="mr-1" />
                      작성
                    </>
                  )}
                </Button>
              ) : null
            }
          />
        }
        getSubmitBlocks={getSubmitBlocks}
        getPreviewBlocks={getPreviewBlocks}
      />
    </div>
  );
}
