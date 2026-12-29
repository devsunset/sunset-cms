'use client';


import { CONTENT_PREVIEW_DRAFT_KEY_PREFIX, ContentForm } from '@/features/content/content/components/ContentForm';
import { DeployWizardModal } from '@/features/content/deploy/components/DeployWizardModal';
import { ContentStudioWorkspace } from '@/features/content/studio/components/ContentStudioWorkspace';
import { IconSave, IconTrash } from '@/shared/components/ui-icons';

import { buildEditContentStudioSubmitActions } from './edit-content-studio-submit-actions';
import { useEditContentStudioActions } from './useEditContentStudioActions';
import { type EditContentStudioPageProps,useEditContentStudioState } from './useEditContentStudioState';

import { Button } from '@sunset/ui';

export function EditContentStudioPage({ params }: EditContentStudioPageProps) {
  const state = useEditContentStudioState({ params });
  const actions = useEditContentStudioActions(state);
  const model = { ...state, ...actions };
  const { isLoading, contentQueryError, content } = model;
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
  const { isPending, studioBlocks, setContentTypeIdFromTemplate, formRemountKey, deployModalOpen, setDeployModalOpen, cancelModalOpen, setCancelModalOpen, id, queryClient, canContentUpdate, canContentDelete, layoutToolbarRef, draftValuesRef, isSaveBlockedByDeployApproval, saveBlockedReason, isDeleteBlockedByDeployApproval, scheduleDraftSaveFromUser, setStudioBlocksFromUser, handleLocalDraftRestore, getSubmitBlocks, getPreviewBlocks, localDraftRestoreAvailable } = model;
  const { onSubmit, onDelete, isDeleteBlockedByPublished, deleteDisabledReason, flat, slugSegmentDefault, siteNodeIdForForm } = submit;
  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col">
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
        onSubmit={onSubmit}
        onDelete={onDelete}
        deleteDisabled={isDeleteBlockedByPublished}
        deleteDisabledReason={deleteDisabledReason}
        submitLabel="저장"
        loading={isPending}
        layoutHeaderToolbarRef={layoutToolbarRef}
        hideReplacementFooter
        editorReplacement={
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
                  <p className="mr-auto text-xs font-semibold text-amber-700">
                    발행 신청 상태인 경우 저장/삭제가 불가합니다.
                  </p>
                ) : null}
                {canContentDelete ? (
                  <Button
                    type="button"
                    variant="destructive"
                    className="h-9 shrink-0 whitespace-nowrap"
                    disabled={isPending || isDeleteBlockedByPublished || isDeleteBlockedByDeployApproval}
                    title={(() => {
                      if (isDeleteBlockedByDeployApproval) {
                        return '발행 승인 요청이 진행 중인 콘텐츠는 삭제할 수 없습니다.';
                      }
                      if (isDeleteBlockedByPublished) {
                        return deleteDisabledReason ?? undefined;
                      }
                      return '콘텐츠 삭제';
                    })()}
                    onClick={() => {
                      void onDelete();
                    }}
                  >
                    <IconTrash className="mr-1" />
                    삭제
                  </Button>
                ) : null}
                {canContentUpdate ? (
                  <Button
                    type="submit"
                    className="h-9 shrink-0 whitespace-nowrap"
                    disabled={isPending || isSaveBlockedByDeployApproval}
                    data-testid="content-form-submit"
                    title={isSaveBlockedByDeployApproval ? (saveBlockedReason ?? '저장할 수 없습니다') : '저장하기'}
                  >
                    {isPending ? (
                      '처리 중...'
                    ) : (
                      <>
                        <IconSave className="mr-1" />
                        저장
                      </>
                    )}
                  </Button>
                ) : null}
              </>
            }
          />
        }
        getSubmitBlocks={getSubmitBlocks}
        getPreviewBlocks={getPreviewBlocks}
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
