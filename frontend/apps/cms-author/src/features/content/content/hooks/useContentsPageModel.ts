

import { useContentsPageModelActions } from './useContentsPageModelActions';
import { useContentsPageModelDerivedView } from './useContentsPageModelDerivedView';
import { useContentsPageModelState } from './useContentsPageModelState';
export function useContentsPageModel() {
  const state = useContentsPageModelState();
  const actions = useContentsPageModelActions(state);
  const derived = useContentsPageModelDerivedView(state, actions);
  const { page, setPage, pageSize, setPageSize, selectedSiteNodeId, setSelectedSiteNodeId, filtersExpanded, setFiltersExpanded, draftFilters, setDraftFilters, appliedFilters, nodeModalOpen, setNodeModalOpen, editingNodeId, nodeForm, setNodeForm, isCmsCreateFixedMode, isPending, expandedNodeIds, setExpandedNodeIds, contentSorting, setContentSorting, nodeDeleteModalOpen, nodeDeleteCheckLoading, nodeDeleteConfirmText, setNodeDeleteConfirmText, nodeDeleteContext, isLoading, error, refetchContents, includeDescendants, siteNodes, effectiveSiteNodeId, createSiteNode, updateSiteNode, deleteSiteNode, contents, total, totalPages, latestDeployReqByContentId, allowedBindingTypes, appScreenBindingOptions, appScreenBindingRefTrimmed, showLegacyUnknownAppScreen, showKnownAppScreenNotInSelect, selectedNode, selectedNodePath, getContentRowId, editingNodeDescendantsCount, visibleTree } = state;
  const { openCreateModal, openEditModal, saveNode, canCreateSiteNodes, canUpdateSiteNodes, canDeleteSiteNodes, canLinkContentToStudio, canCreateContentFlow } = actions;
  const { contentColumns, openDeleteNodeModal, closeDeleteNodeModal, runDeleteNode, onPageSizeChange, applySearch, resetSearch, onSelectSiteNode, includeDescendantsText, nodeModalTitle, nodeFieldClassName, slugFieldClassName, canManageLeafModule } = derived;

  return {
    page,
    setPage,
    pageSize,
    setPageSize,
    selectedSiteNodeId,
    setSelectedSiteNodeId,
    effectiveSiteNodeId,
    canManageLeafModule,
    includeDescendants,
    nodeModalOpen,
    setNodeModalOpen,
    editingNodeId,
    nodeForm,
    setNodeForm,
    isCmsCreateFixedMode,
    isPending,
    expandedNodeIds,
    setExpandedNodeIds,
    contentSorting,
    setContentSorting,
    nodeDeleteModalOpen,
    nodeDeleteCheckLoading,
    nodeDeleteConfirmText,
    setNodeDeleteConfirmText,
    nodeDeleteContext,
    siteNodes,
    isLoading,
    listError: error,
    refetchContents,
    contents,
    total,
    totalPages,
    allowedBindingTypes,
    appScreenBindingOptions,
    appScreenBindingRefTrimmed,
    showLegacyUnknownAppScreen,
    showKnownAppScreenNotInSelect,
    selectedNode,
    selectedNodePath,
    getContentRowId,
    visibleTree,
    createSiteNode,
    updateSiteNode,
    deleteSiteNode,
    contentColumns,
    openCreateModal,
    openEditModal,
    saveNode,
    openDeleteNodeModal,
    closeDeleteNodeModal,
    runDeleteNode,
    onPageSizeChange,
    onSelectSiteNode,
    filtersExpanded,
    setFiltersExpanded,
    draftFilters,
    setDraftFilters,
    appliedFilters,
    applySearch,
    resetSearch,
    includeDescendantsText,
    nodeModalTitle,
    nodeFieldClassName,
    slugFieldClassName,
    editingNodeDescendantsCount,
    canCreateSiteNodes,
    canUpdateSiteNodes,
    canDeleteSiteNodes,
    canCreateContentFlow,
    canLinkContentToStudio,
    latestDeployReqByContentId,
  };
}

export type ContentsPageModel = ReturnType<typeof useContentsPageModel>;
