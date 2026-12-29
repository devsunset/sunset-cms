'use client';


import { DeployWizardModal } from '@/features/content/deploy/components/DeployWizardModal';

import { SiteNodeDeleteModal } from './site-node-delete-modal';
import { SiteNodeFormModal } from './site-node-form-modal';
import { useContentsPageViewModel } from './useContentsPageViewModel';

type ContentsPageViewSecondaryViewProps = Readonly<{ model: ReturnType<typeof useContentsPageViewModel> }>;

export function ContentsPageViewSecondaryView({ model }: ContentsPageViewSecondaryViewProps) {
  const { deployModalOpen, setDeployModalOpen, deployWizardContentIds, cancelModalOpen, setCancelModalOpen, cancelTargetIds, nodeModalOpen, setNodeModalOpen, nodeForm, setNodeForm, isCmsCreateFixedMode, nodeDeleteModalOpen, nodeDeleteConfirmText, setNodeDeleteConfirmText, nodeDeleteContext, siteNodes, allowedBindingTypes, appScreenBindingOptions, appScreenBindingRefTrimmed, showLegacyUnknownAppScreen, showKnownAppScreenNotInSelect, createSiteNode, updateSiteNode, deleteSiteNode, saveNode, closeDeleteNodeModal, runDeleteNode, nodeModalTitle, nodeFieldClassName, slugFieldClassName, editingNodeDescendantsCount, canManageLeafModule, editingNodeId, canCreateSiteNodes, canUpdateSiteNodes, queryClient } = model;
  return (
    <>
      <DeployWizardModal
        open={deployModalOpen}
        onClose={() => setDeployModalOpen(false)}
        mode="DEPLOY"
        contentIds={deployWizardContentIds}
        onSubmitted={() => {
          // 목록의 발행 상태 pill/버튼 비활성화 등에 사용
          queryClient
            .invalidateQueries({ queryKey: ['deploy-request-by-content'] })
            .catch(() => undefined);
        }}
      />
      <DeployWizardModal
        open={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        mode="CANCEL"
        contentIds={cancelTargetIds}
        onSubmitted={() => {
          queryClient
            .invalidateQueries({ queryKey: ['deploy-request-by-content'] })
            .catch(() => undefined);
        }}
      />

      <SiteNodeDeleteModal
        open={nodeDeleteModalOpen}
        onClose={closeDeleteNodeModal}
        nodeDeleteContext={nodeDeleteContext}
        nodeDeleteConfirmText={nodeDeleteConfirmText}
        setNodeDeleteConfirmText={setNodeDeleteConfirmText}
        deletePending={deleteSiteNode.isPending}
        onConfirmDelete={runDeleteNode}
      />

      <SiteNodeFormModal
        open={nodeModalOpen}
        onClose={() => setNodeModalOpen(false)}
        nodeModalTitle={nodeModalTitle}
        nodeForm={nodeForm}
        setNodeForm={setNodeForm}
        isCmsCreateFixedMode={isCmsCreateFixedMode}
        allowedBindingTypes={allowedBindingTypes}
        appScreenBindingOptions={appScreenBindingOptions}
        appScreenBindingRefTrimmed={appScreenBindingRefTrimmed}
        showLegacyUnknownAppScreen={showLegacyUnknownAppScreen}
        showKnownAppScreenNotInSelect={showKnownAppScreenNotInSelect}
        siteNodes={siteNodes}
        nodeFieldClassName={nodeFieldClassName}
        childSiteNodesCount={editingNodeDescendantsCount}
        slugFieldClassName={slugFieldClassName}
        createPending={createSiteNode.isPending}
        updatePending={updateSiteNode.isPending}
        onSave={saveNode}
        canSaveNode={
          editingNodeId == null ? canCreateSiteNodes : canUpdateSiteNodes
        }
        canManageLeafModule={canManageLeafModule}
        isHomeRootNode={(() => {
          const editing = siteNodes.find((n) => n.id === editingNodeId);
          return (
            editing != null
            && editing.parentId == null
            && editing.path.trim() === ''
          );
        })()}
      />
    </>
  );
}
