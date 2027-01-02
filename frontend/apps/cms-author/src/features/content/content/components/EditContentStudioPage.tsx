'use client';


import { CONTENT_PREVIEW_DRAFT_KEY_PREFIX, ContentForm } from '@/features/content/content/components/ContentForm';
import { ContentLifecycleModal } from '@/features/content/content/components/ContentLifecycleModal';
import { ContentLockBanner } from '@/features/content/content/components/ContentLockBanner';
import { useContentLock } from '@/features/content/content/hooks/useContentLock';
import { clearContentLocalDraft } from '@/features/content/content/lib/content-local-draft';
import { lockHolderLabel } from '@/features/content/content/lib/content-lock';
import { DeployWizardModal } from '@/features/content/deploy/components/DeployWizardModal';
import { ContentStudioWorkspace } from '@/features/content/studio/components/ContentStudioWorkspace';
import type { ContentResponse } from '@/features/content/types/types/content';
import { canPermissionUnsafe } from '@/features/system/rbac/hooks/useRbacSession';
import { IconTrash } from '@/shared/components/UiIcons';

import { buildEditContentStudioSubmitActions } from './EditContentStudioSubmitActions';
import { useEditContentStudioActions } from './useEditContentStudioActions';
import { type EditContentStudioPageProps,useEditContentStudioState } from './useEditContentStudioState';

import { parseStudioBlocksFromMetadata } from '@sunset/cms-blocks';
import { Button } from '@sunset/ui';

export function EditContentStudioPage({ params }: EditContentStudioPageProps) {
  const state = useEditContentStudioState({ params });
  const actions = useEditContentStudioActions(state);
  const model = { ...state, ...actions };
  const { isLoading, contentQueryError, content } = model;
  // 편집 잠금: 수정 권한이 있을 때만 획득한다. 다른 사용자 보유 시 읽기 전용이 된다.
  const lockState = useContentLock(model.id, model.canContentUpdate);
  const lockReadOnly =
    lockState.state === 'locked-by-other' || lockState.state === 'lost-to-other-window';
  const canForceReleaseLock = canPermissionUnsafe(
    model.rbacSession,
    'CONTENT_LOCK',
    'UPDATE',
  );
  if (isLoading) {
    return <p className="p-8 text-muted-foreground">불러오는 중...</p>;
  }
  if (contentQueryError != null) {
    return <p className="p-8 text-muted-foreground">콘텐츠를 불러오지 못했습니다.</p>;
  }
  if (!content) {
    return <p className="p-8 text-muted-foreground">콘텐츠를 찾을 수 없습니다.</p>;
  }
  const submit = buildEditContentStudioSubmitActions(model, content);
  const { isPending, studioBlocks, setContentTypeIdFromTemplate, formRemountKey, deployModalOpen, setDeployModalOpen, lifecycleModalOpen, setLifecycleModalOpen, canContentUpdate, setLocalContentOverride, setStudioBlocks, setFormRemountKey, cancelModalOpen, setCancelModalOpen, id, queryClient, canContentDelete, layoutToolbarRef, draftValuesRef, isSaveBlockedByDeployApproval, isDeleteBlockedByDeployApproval, scheduleDraftSaveFromUser, setStudioBlocksFromUser, handleLocalDraftRestore, getSubmitBlocks, getPreviewBlocks, localDraftRestoreAvailable } = model;
  const { onSubmit, onDelete, isDeleteBlockedByPublished, deleteDisabledReason, flat, slugSegmentDefault, siteNodeIdForForm } = submit;
  const guardedOnSubmit: typeof onSubmit = async (values, blocks) => {
    if (lockReadOnly) {
      model.toast({
        title: '저장할 수 없습니다',
        description:
          lockState.state === 'locked-by-other'
            ? `${lockHolderLabel(lockState.lock)}님이 편집 중입니다. 잠금이 해제된 뒤 저장하세요.`
            : '같은 계정의 다른 창에서 편집 중입니다. 이 창에서 잠금을 다시 획득한 뒤 저장하세요.',
        variant: 'warning',
      });
      return;
    }
    await onSubmit(values, blocks);
  };
  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col">
      <ContentLockBanner lockState={lockState} canForceRelease={canForceReleaseLock} />
      <ContentForm
        key={`${content.id}-${formRemountKey}`}
        contentId={content.id}
        previewDraftStorageKey={`${CONTENT_PREVIEW_DRAFT_KEY_PREFIX}${content.id}`}
        draftValuesRef={draftValuesRef}
        onDraftFieldsChange={scheduleDraftSaveFromUser}
        defaultValues={{
          title: content.title,
          slug: slugSegmentDefault,
          siteNodeId: siteNodeIdForForm,
          ...flat,
        }}
        lockSiteNodeSelection
        onSubmit={guardedOnSubmit}
        onDelete={onDelete}
        deleteDisabled={isDeleteBlockedByPublished}
        deleteDisabledReason={deleteDisabledReason}
        submitLabel="저장"
        loading={isPending}
        layoutHeaderToolbarRef={layoutToolbarRef}
        hideReplacementFooter
        editorReplacement={
          <div inert={lockReadOnly} aria-readonly={lockReadOnly || undefined} className="flex min-h-0 flex-1 flex-col">
          <ContentStudioWorkspace
            contentStudioHistoryKey={`${content.id}-${formRemountKey}`}
            blocks={studioBlocks}
            setBlocks={setStudioBlocksFromUser}
            localDraftRestoreAvailable={localDraftRestoreAvailable}
            onLocalDraftRestoreClick={() => {
              void handleLocalDraftRestore();
            }}
            onTemplateContentTypeApplied={setContentTypeIdFromTemplate}
            canvasFooterActions={
              <>
                {isSaveBlockedByDeployApproval ? (
                  <p className="mr-auto text-xs font-medium text-foreground">
                    <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-muted0" />발행 신청 상태인 경우 저장/휴지통 이동이 불가합니다.
                  </p>
                ) : null}
                {canContentDelete ? (
                  <Button
                    type="button"
                    variant="destructive"
                    className="h-8 shrink-0 whitespace-nowrap"
                    disabled={isPending || isDeleteBlockedByPublished || isDeleteBlockedByDeployApproval || lockReadOnly}
                    title={(() => {
                      if (isDeleteBlockedByDeployApproval) {
                        return '발행 승인 요청이 진행 중인 콘텐츠는 휴지통으로 이동할 수 없습니다.';
                      }
                      if (isDeleteBlockedByPublished) {
                        return deleteDisabledReason ?? undefined;
                      }
                      return '콘텐츠 휴지통으로 이동';
                    })()}
                    onClick={() => {
                      void onDelete();
                    }}
                  >
                    <IconTrash className="mr-1" />
                    휴지통으로 이동
                  </Button>
                ) : null}
              </>
            }
          />
          </div>
        }
        getSubmitBlocks={getSubmitBlocks}
        getPreviewBlocks={getPreviewBlocks}
      />

      <ContentLifecycleModal
        open={lifecycleModalOpen}
        onClose={() => setLifecycleModalOpen(false)}
        content={content}
        canUpdate={canContentUpdate}
        onChanged={(next: ContentResponse) => {
          // 로컬 복구 오버라이드가 있으면 일정 변경분만 병합해 헤더 상태가 어긋나지 않게 한다.
          setLocalContentOverride((prev) =>
            prev == null
              ? prev
              : {
                  ...prev,
                  workflowStatus: next.workflowStatus ?? prev.workflowStatus,
                  expiresAt: next.expiresAt ?? null,
                },
          );
        }}
        onRestored={(next: ContentResponse) => {
          clearContentLocalDraft(id);
          setLocalContentOverride(null);
          if (next.metadata != null) {
            setStudioBlocks(
              parseStudioBlocksFromMetadata(
                next.metadata as Record<string, unknown>,
              ).blocks,
            );
          }
          setFormRemountKey((key) => key + 1);
        }}
      />
      <DeployWizardModal
        open={deployModalOpen}
        onClose={() => setDeployModalOpen(false)}
        mode="DEPLOY"
        contentIds={[id]}
        onSubmitted={() => {
          // 헤더 pill(즉시 발행/접수 등)은 이 쿼리 결과에 의존한다.
          queryClient.invalidateQueries({ queryKey: ['deploy-request-by-content'] }).catch(() => undefined);
        }}
      />
      <DeployWizardModal
        open={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        mode="CANCEL"
        contentIds={[id]}
        onSubmitted={() => {
          queryClient.invalidateQueries({ queryKey: ['deploy-request-by-content'] }).catch(() => undefined);
        }}
      />

      {/* Diff는 새 창으로 연다 */}
    </div>
  );
}
