'use client';

/**
 * 자산 목록·저장소 탐색·검색·Facet·상세가 한 화면에 모여 있다.
 *
 * 읽는 순서(데이터 흐름):
 * 1. URL `searchParams` ↔ 로컬 필터 상태 동기화(새로고침·공유 링크 대응).
 * 2. 저장소 그룹·연·월·일 + Facet + 검색어 → `useAssets` / `useAssetFacets`에 같은 스코프로 전달.
 * 3. 왼쪽 레일: `useAssetFolders` 결과를 `buildEffectiveTree`로 트리 UI용 구조로 변환.
 * 4. 본문: 그리드·리스트, 선택 시 일괄 작업, 카드 클릭 시 상세 `AssetDetailsPanel`.
 *
 * API·쿼리스트링 의미는 `services/assets.ts`, React Query 키는 `hooks/useAssets.ts` 등과 대응한다.
 */

import { toInclusiveYmdOrUndefined } from '@/features/assets/asset/components/assets-page/assets-page-helpers';

import { useAssetsPageActions } from './useAssetsPageActions';
import { useAssetsPageDerivedView } from './useAssetsPageDerivedView';
import { useAssetsPageState } from './useAssetsPageState';

export function useAssetsPageMainModel() {
  const state = useAssetsPageState();
  const actions = useAssetsPageActions(state);
  const derived = useAssetsPageDerivedView(state, actions);
  const { uploadPanelOpen, setUploadPanelOpen, groupSelection, page, setPage, pageSize, filterDraft, filterApplied, assetCategories, detailOpen, selectedAsset, detailTab, deleteOpen, setDeleteOpen, selectedIds, setSelectedIds, viewMode, setViewMode, sortBy, setSortBy, sortDir, setSortDir, queryClient, router, deleteMutation, updateMutation, bulkAddTagsMutation, bulkRemoveTagsMutation, showGroupNodes, canCreate, canEdit, canDelete, canReadTrashNav, updateFilterDraft, onSearchFilters, onResetFilters, onPageSizeChange, selectedCount, assetsQuery, facetsQuery, items, marqueeSelection, total, totalPages } = state;
  const { tagsModalOpen, setTagsModalOpen, tagsText, setTagsText, tagsEditMode, setTagsEditMode, openDetail, closeDetail, onDetailTabChange, onRenditionReprocessSuccess, onDeleteSelected, onSaveTags, clearQuickFacetFilters, onDraftFacetApprovalChange, onDraftFacetFileTypeChange, onDraftFacetMimeTypeChange, onDraftFacetUploadedDateRangeChange, onClearFacetDraftOnly } = actions;
  const { facetActiveCount, activeFilterChips, contextPathSegments, assetGridSection, leftRailContent } = derived;
  return {
    queryClient,
    canReadTrashNav,
    assetsQuery,
    canCreate,
    setUploadPanelOpen,
    viewMode,
    setViewMode,
    sortBy,
    setSortBy,
    sortDir,
    setSortDir,
    facetsQuery,
    filterDraft,
    updateFilterDraft,
    filterApplied,
    assetCategories,
    toInclusiveYmdOrUndefined,
    onDraftFacetApprovalChange,
    onDraftFacetFileTypeChange,
    onDraftFacetMimeTypeChange,
    onDraftFacetUploadedDateRangeChange,
    onClearFacetDraftOnly,
    onSearchFilters,
    onResetFilters,
    clearQuickFacetFilters,
    facetActiveCount,
    pageSize,
    onPageSizeChange,
    totalPages,
    leftRailContent,
    assetGridSection,
    contextPathSegments,
    activeFilterChips,
    items,
    total,
    page,
    setPage,
    selectedCount,
    openDetail,
    canEdit,
    setTagsModalOpen,
    selectedIds,
    setSelectedIds,
    onDeleteSelected,
    deleteMutation,
    canDelete,
    detailOpen,
    selectedAsset,
    detailTab,
    onDetailTabChange,
    closeDetail,
    setDeleteOpen,
    onRenditionReprocessSuccess,
    deleteOpen,
    uploadPanelOpen,
    groupSelection,
    showGroupNodes,
    router,
    tagsModalOpen,
    tagsEditMode,
    setTagsEditMode,
    bulkAddTagsMutation,
    bulkRemoveTagsMutation,
    tagsText,
    setTagsText,
    updateMutation,
    onSaveTags,
    marqueeSelection,
  };
}

export type AssetsPageMainViewModel = ReturnType<typeof useAssetsPageMainModel>;
