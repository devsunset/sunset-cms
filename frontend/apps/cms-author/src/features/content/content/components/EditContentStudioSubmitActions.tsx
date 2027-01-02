'use client';


import { clearContentLocalDraft, saveContentLocalDraft } from '@/features/content/content/lib/content-local-draft';
import { getContentLockToken } from '@/features/content/content/lib/content-lock';
import { deleteContent, updateContent } from '@/features/content/content/services/content';
import { buildMetadataFromForm, flattenMetadataForForm } from '@/features/content/content/services/content-form';
import { parseCanvasBlocksExcludingStudio } from '@/features/content/studio/lib/map-studio-to-content-blocks';
import type { ContentFormValues, ContentResponse } from '@/features/content/types/types/content';
import { confirmAction } from '@/shared/lib/confirm-action';
import { runWithGlobalLoading } from '@/shared/lib/global-loading-store';

import { buildLocalDraftPayloadFromServerContent } from './edit-content-studio-helpers';
import { useEditContentStudioActions } from './useEditContentStudioActions';
import { useEditContentStudioState } from './useEditContentStudioState';

import type { ApiResponse } from '@sunset/api-common';
import { type AnyContentBlock as ContentBlock, withStudioBlocksInMetadata } from '@sunset/cms-blocks';

type EditContentStudioModel = ReturnType<typeof useEditContentStudioState> & ReturnType<typeof useEditContentStudioActions>;

export function buildEditContentStudioSubmitActions(model: EditContentStudioModel, content: ContentResponse) {
  const { setLocalContentOverride, startTransition, studioBlocks, contentTypeIdFromTemplate, setContentTypeIdFromTemplate, setLocalDraftUiGeneration, toast, id, router, queryClient, allowLocalDraftFlushRef, isSaveBlockedByDeployApproval, saveBlockedReason, isDeleteBlockedByDeployApproval } = model;
  const serviceStatusCode = content.serviceStatus ?? '';
  const isDeleteBlockedByPublished = serviceStatusCode === 'PUBLISHED';
  const deleteDisabledReason = isDeleteBlockedByPublished
    ? '발행 상태가 발행이면 휴지통으로 이동할 수 없습니다. 발행 취소 후 이동해 주세요.'
    : undefined;

  const onSubmit = async (values: ContentFormValues, _blocks: ContentBlock[]) => {
    if (isSaveBlockedByDeployApproval) {
      toast({
        title: '저장할 수 없습니다',
        description: saveBlockedReason,
        variant: 'warning',
      });
      return;
    }
    if (!(await confirmAction(`콘텐츠를 저장하시겠습니까?\n제목: ${values.title}`))) {
      return;
    }
    startTransition(async () => {
      const meta = content.metadata as Record<string, unknown> | null | undefined;
      const canvasBlocks = parseCanvasBlocksExcludingStudio(meta);
      const built = buildMetadataFromForm(values, canvasBlocks, meta);
      if (!built.ok) {
        toast({ title: built.message, variant: 'warning' });
        return;
      }
      const nextMetadata = withStudioBlocksInMetadata(built.metadata, studioBlocks);
      const prevMeta = content.metadata as Record<string, unknown> | null | undefined;
      const typeFromMeta =
        prevMeta != null && typeof prevMeta.contentTypeId === 'number' ? prevMeta.contentTypeId : null;
      const resolvedContentTypeId =
        content.contentTypeId ?? typeFromMeta ?? contentTypeIdFromTemplate ?? null;
      const result = await runWithGlobalLoading(() =>
        updateContent(id, {
          title: values.title,
          slug: values.slug?.trim() || null,
          metadata: nextMetadata,
          siteNodeId: values.siteNodeId ?? null,
          contentTypeId: resolvedContentTypeId,
          /**
           * 명시적 저장 버튼 경로에서만 워크플로를 수정중으로 맞춤(자동 저장·로컬 드래프트와 구분).
           * 예약 발행·승인 대기 중에는 status를 보내지 않는다(보내면 예약·상신이 조용히 풀린다).
           */
          status:
            content.workflowStatus === 'SCHEDULED' ||
            content.workflowStatus === 'PENDING_APPROVAL'
              ? undefined
              : 'EDITING_IN_PROGRESS',
          lockToken: getContentLockToken(id),
        }),
      );
      if (!result.success) {
        const code = result.code ?? '';
        let variant: 'warning' | 'destructive' = 'destructive';
        if (code === 'NETWORK_ERROR' || code === 'CLIENT_ERROR') {
          variant = 'warning';
        }
        toast({
          title: '콘텐츠 수정 실패',
          description: result.message ?? '요청 처리 중 오류가 발생했습니다.',
          variant,
        });
        return;
      }

      toast({
        title: '콘텐츠가 저장되었습니다 (작업본)',
        variant: 'success',
      });

      setContentTypeIdFromTemplate(null);

      const serverBody = result.data != null && typeof result.data === 'object' ? (result.data as ContentResponse) : null;
      queryClient.setQueryData<ApiResponse<ContentResponse>>(['author-content', id], (prev) => {
        const base = prev?.success && prev.data != null ? prev.data : content;
        if (base == null) {
          return prev;
        }
        return {
          success: true,
          code: prev?.code ?? result.code ?? 'OK',
          message: prev?.message ?? result.message ?? '',
          timestamp: result.timestamp ?? prev?.timestamp ?? new Date().toISOString(),
          data: {
            ...base,
            ...serverBody,
            title: values.title,
            slug: values.slug?.trim() || null,
            siteNodeId: values.siteNodeId ?? null,
            contentTypeId: serverBody?.contentTypeId ?? resolvedContentTypeId ?? base.contentTypeId,
            metadata: nextMetadata,
            updatedAt: serverBody?.updatedAt ?? base.updatedAt,
          },
        };
      });

      await queryClient.invalidateQueries({ queryKey: ['author-contents'] });
      clearContentLocalDraft(id);
      allowLocalDraftFlushRef.current = true;
      const mergedForLocal: ContentResponse = {
        ...content,
        ...serverBody,
        title: values.title,
        slug: values.slug?.trim() || null,
        siteNodeId: values.siteNodeId ?? null,
        contentTypeId: serverBody?.contentTypeId ?? resolvedContentTypeId ?? content.contentTypeId,
        metadata: nextMetadata,
        updatedAt: serverBody?.updatedAt ?? content.updatedAt,
      };
      saveContentLocalDraft(buildLocalDraftPayloadFromServerContent(mergedForLocal, id));
      setLocalContentOverride(null);
      setLocalDraftUiGeneration((n) => n + 1);
    });
  };

  const onDelete = async () => {
    if (isDeleteBlockedByDeployApproval) {
      toast({
        title: '휴지통으로 이동할 수 없습니다',
        description: '발행 승인 요청이 진행 중(접수/결재중/처리중)인 콘텐츠는 휴지통으로 이동할 수 없습니다.',
        variant: 'warning',
      });
      return;
    }
    if (isDeleteBlockedByPublished) {
      toast({
        title: '발행 상태 콘텐츠는 휴지통으로 이동할 수 없습니다',
        description: '발행 취소 요청으로 상태 변경 후 휴지통으로 이동해 주세요.',
        variant: 'warning',
      });
      return;
    }
    const deleteTitle =
      content.title != null && content.title.trim().length > 0 ? content.title.trim() : '제목 없음';
    const confirmed = await confirmAction(`콘텐츠를 휴지통으로 이동하시겠습니까? 휴지통에서 복원할 수 있습니다.\n제목: ${deleteTitle}`);
    if (!confirmed) {
      return;
    }
    startTransition(async () => {
      const result = await runWithGlobalLoading(() => deleteContent(id));
      if (!result.success) {
        toast({
          title: '콘텐츠 휴지통 이동 실패',
          description: result.message ?? '요청 처리 중 오류가 발생했습니다.',
          variant: 'destructive',
        });
        return;
      }
      toast({
        title: '콘텐츠가 휴지통으로 이동했습니다',
        variant: 'success',
      });
      clearContentLocalDraft(id);
      await queryClient.cancelQueries({ queryKey: ['author-content', id] });
      queryClient.removeQueries({ queryKey: ['author-content', id] });
      await queryClient.invalidateQueries({ queryKey: ['author-contents'] });
      await queryClient.invalidateQueries({
        queryKey: ['author-contents-trash'],
      });
      router.push('/admin/content/contents');
      router.refresh();
    });
  };

  const meta = content.metadata;
  const flat = flattenMetadataForForm(meta);
  const slugSegmentDefault = (content.slug ?? '').trim();
  const siteNodeIdForForm =
    content.siteNodeId != null &&
    Number.isFinite(content.siteNodeId) &&
    content.siteNodeId > 0
      ? content.siteNodeId
      : undefined;
  return { serviceStatusCode, isDeleteBlockedByPublished, deleteDisabledReason, onSubmit, onDelete, meta, flat, slugSegmentDefault, siteNodeIdForForm };
}
