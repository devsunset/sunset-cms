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
import { useMemo } from 'react';

import { GROUP_SELECTION_ALL } from '@/features/assets/asset/components/asset-upload/AssetUploadWizard';
import { buildActiveFilterChips, buildContextPathSegments, EMPTY_ASSET_LIST_SEARCH_FILTERS, toInclusiveYmdOrUndefined } from '@/features/assets/asset/components/assets-page/assets-page-helpers';

import { computeAssetGridEmptyListKind, computeHasNarrowingFilters, countFacetActiveFilters } from './assets-page-filters';
import { AssetGridEmptyStateHintView, renderAssetGridSection } from './AssetsPageGrid';
import { AssetsPageStorageRail } from './AssetsPageStorageRail';
import { useAssetsPageActions } from './useAssetsPageActions';
import { useAssetsPageState } from './useAssetsPageState';

export function useAssetsPageDerivedView(state: ReturnType<typeof useAssetsPageState>, actions: ReturnType<typeof useAssetsPageActions>) {
  const { setUploadPanelOpen, groupSelection, selectedYear, setSelectedYear, selectedMonth, setSelectedMonth, selectedDay, setSelectedDay, setPage, setFilterDraft, filterApplied, setFilterApplied, assetCategories, selectedIds, viewMode, sortBy, sortDir, expandedYear, expandedMonth, expandedGroupCodesInRail, accessibleCodes, viewAllAllowed, showGroupNodes, canCreate, appliedCategoryId, updateQuery, pushFolderToUrl, selectedCount, onListHeaderSort, foldersQuery, effectiveTree, allScopeTree, groupCodeToLabel, assetsQuery, facetsQuery, items, marqueeSelection, onResetSelection } = state;
  const { openDetail, onAssetActivate, onDeleteSelected, handleFolderYearClick, handleFolderMonthClick, handleFolderDaySelect, selectAllAssetsRoot, selectGroupFilterOnly, toggleGroupRailExpanded, handleFolderYearClickForGroup, handleFolderMonthClickForGroup, handleFolderDaySelectForGroup, clearQuickFacetFilters } = actions;
  const facetActiveCount = useMemo(
    () =>
      countFacetActiveFilters({
        approvalStatus: filterApplied.approvalStatus,
        fileType: filterApplied.fileType,
        mimeType: filterApplied.mimeType,
        uploadedDateFrom: filterApplied.uploadedDateFrom,
        uploadedDateTo: filterApplied.uploadedDateTo,
        categoryId: filterApplied.categoryId,
      }),
    [
      filterApplied.approvalStatus,
      filterApplied.fileType,
      filterApplied.mimeType,
      filterApplied.uploadedDateFrom,
      filterApplied.uploadedDateTo,
      filterApplied.categoryId,
    ],
  );

  const hasNarrowingFilters = useMemo(
    () =>
      computeHasNarrowingFilters({
        appliedQ: filterApplied.q,
        mimeType: filterApplied.mimeType,
        fileType: filterApplied.fileType,
        approvalStatus: filterApplied.approvalStatus,
        uploadedDateFrom: filterApplied.uploadedDateFrom,
        uploadedDateTo: filterApplied.uploadedDateTo,
        categoryId: filterApplied.categoryId,
        selectedYear,
        selectedMonth,
        selectedDay,
        showGroupNodes,
        viewAllAllowed,
        groupSelection,
      }),
    [
      filterApplied.q,
      filterApplied.mimeType,
      filterApplied.fileType,
      filterApplied.approvalStatus,
      filterApplied.uploadedDateFrom,
      filterApplied.uploadedDateTo,
      filterApplied.categoryId,
      selectedYear,
      selectedMonth,
      selectedDay,
      showGroupNodes,
      viewAllAllowed,
      groupSelection,
    ],
  );

  const activeFilterChips = useMemo(
    () =>
      buildActiveFilterChips({
        appliedQ: filterApplied.q,
        showGroupNodes,
        viewAllAllowed,
        groupSelection,
        groupCodeToLabel,
        selectedYear,
        selectedMonth,
        selectedDay,
        approvalStatus: filterApplied.approvalStatus,
        fileType: filterApplied.fileType,
        mimeType: filterApplied.mimeType,
        uploadedDateFrom: filterApplied.uploadedDateFrom,
        uploadedDateTo: filterApplied.uploadedDateTo,
        categoryLabel:
          appliedCategoryId == null
            ? null
            : (assetCategories.find((c) => c.id === appliedCategoryId)?.name ??
              `#${appliedCategoryId}`),
        onClearCategory: () => {
          setFilterDraft((prev) => ({ ...prev, categoryId: undefined }));
          setFilterApplied((prev) => ({ ...prev, categoryId: undefined }));
          setPage(0);
          updateQuery({ categoryId: undefined });
        },
        facetsData: facetsQuery.data,
        toInclusiveYmd: toInclusiveYmdOrUndefined,
        onClearSearch: () => {
          setFilterDraft((p) => ({ ...p, q: '' }));
          setFilterApplied((p) => ({ ...p, q: '' }));
          updateQuery({ q: undefined });
        },
        onClearGroupChip: () => {
          selectAllAssetsRoot();
        },
        onClearTreeDate: () => {
          setSelectedYear(null);
          setSelectedMonth(null);
          setSelectedDay(null);
          pushFolderToUrl(groupSelection, null, null, null);
        },
        onClearApproval: () => {
          setFilterDraft((p) => ({ ...p, approvalStatus: undefined }));
          setFilterApplied((p) => ({ ...p, approvalStatus: undefined }));
          setPage(0);
          updateQuery({ approvalStatus: undefined });
        },
        onClearFileType: () => {
          setFilterDraft((p) => ({ ...p, fileType: undefined }));
          setFilterApplied((p) => ({ ...p, fileType: undefined }));
          setPage(0);
          updateQuery({ fileType: undefined });
        },
        onClearMime: () => {
          setFilterDraft((p) => ({ ...p, mimeType: undefined }));
          setFilterApplied((p) => ({ ...p, mimeType: undefined }));
          setPage(0);
          updateQuery({ mimeType: undefined });
        },
        onClearUploadedRange: () => {
          setFilterDraft((p) => ({
            ...p,
            uploadedDateFrom: undefined,
            uploadedDateTo: undefined,
          }));
          setFilterApplied((p) => ({
            ...p,
            uploadedDateFrom: undefined,
            uploadedDateTo: undefined,
          }));
          setPage(0);
          updateQuery({
            uploadedDateFrom: undefined,
            uploadedDateTo: undefined,
          });
        },
      }),
    [
      filterApplied.q,
      filterApplied.approvalStatus,
      filterApplied.fileType,
      filterApplied.mimeType,
      filterApplied.uploadedDateFrom,
      filterApplied.uploadedDateTo,
      appliedCategoryId,
      assetCategories,
      showGroupNodes,
      viewAllAllowed,
      groupSelection,
      groupCodeToLabel,
      selectedYear,
      selectedMonth,
      selectedDay,
      facetsQuery.data,
      pushFolderToUrl,
      selectAllAssetsRoot,
      updateQuery,
      setFilterApplied,
      setFilterDraft,
      setPage,
      setSelectedDay,
      setSelectedMonth,
      setSelectedYear,
    ],
  );

  // 검색 스코프 안내 문구는 UI에서 제거됨.

  const contextPathSegments = useMemo(
    () =>
      buildContextPathSegments({
        showGroupNodes,
        viewAllAllowed,
        groupSelection,
        groupCodeToLabel,
        selectedYear,
        selectedMonth,
        selectedDay,
        onSelectAllAssetsRoot: selectAllAssetsRoot,
        onSelectGroupFilterOnly: selectGroupFilterOnly,
        onNavigateSingleStorageRoot: () => {
          setSelectedYear(null);
          setSelectedMonth(null);
          setSelectedDay(null);
          pushFolderToUrl(groupSelection, null, null, null);
        },
        onNavigateYearCrumb: () => {
          setSelectedMonth(null);
          setSelectedDay(null);
          pushFolderToUrl(groupSelection, selectedYear, null, null);
        },
        onNavigateMonthCrumb: () => {
          setSelectedDay(null);
          pushFolderToUrl(groupSelection, selectedYear, selectedMonth, null);
        },
        onNavigateDayCrumb: () => {
          pushFolderToUrl(
            groupSelection,
            selectedYear,
            selectedMonth,
            selectedDay,
          );
        },
      }),
    [
      showGroupNodes,
      viewAllAllowed,
      groupSelection,
      groupCodeToLabel,
      selectedYear,
      selectedMonth,
      selectedDay,
      selectAllAssetsRoot,
      selectGroupFilterOnly,
      pushFolderToUrl,
      setSelectedDay,
      setSelectedMonth,
      setSelectedYear,
    ],
  );

  const assetGridEmptyListKind = useMemo(
    () =>
      computeAssetGridEmptyListKind(
        assetsQuery.isLoading,
        items.length,
        hasNarrowingFilters,
      ),
    [assetsQuery.isLoading, items.length, hasNarrowingFilters],
  );

  const assetGridEmptyStateHint = useMemo(
    () => (
      <AssetGridEmptyStateHintView
        isLoading={assetsQuery.isLoading}
        itemsLength={items.length}
        hasNarrowingFilters={hasNarrowingFilters}
        canCreate={canCreate}
        onQuickReset={clearQuickFacetFilters}
        onFullReset={() => {
          onResetSelection();
          clearQuickFacetFilters();
          setFilterDraft(EMPTY_ASSET_LIST_SEARCH_FILTERS);
          setFilterApplied(EMPTY_ASSET_LIST_SEARCH_FILTERS);
          updateQuery({ q: undefined });
        }}
        onOpenUpload={() => setUploadPanelOpen(true)}
      />
    ),
    [
      assetsQuery.isLoading,
      items.length,
      hasNarrowingFilters,
      canCreate,
      clearQuickFacetFilters,
      onResetSelection,
      updateQuery,
      setFilterApplied,
      setFilterDraft,
      setUploadPanelOpen,
    ],
  );

  const assetGridSection = renderAssetGridSection({
    isLoading: assetsQuery.isLoading,
    items,
    viewMode,
    selectedIds,
    selectedCount,
    onAssetActivate,
    suppressOpenClick: marqueeSelection.suppressClick,
    openDetail,
    onDeleteSelected: () => onDeleteSelected(),
    sortBy,
    sortDir,
    onListHeaderSort,
    emptyListKind: assetGridEmptyListKind,
    emptyStateHint: assetGridEmptyStateHint,
  });

  const rootAllAssetsRowActive =
    viewAllAllowed &&
    showGroupNodes &&
    groupSelection === GROUP_SELECTION_ALL &&
    selectedYear == null &&
    selectedMonth == null &&
    selectedDay == null;

  const singleTreeRootRowActive =
    !showGroupNodes &&
    selectedYear == null &&
    selectedMonth == null &&
    selectedDay == null;

  const leftRailContent = (
    <AssetsPageStorageRail
      onResetSelection={onResetSelection}
      showGroupNodes={showGroupNodes}
      viewAllAllowed={viewAllAllowed}
      accessibleCodes={accessibleCodes}
      foldersData={foldersQuery.data ?? []}
      expandedGroupCodesInRail={expandedGroupCodesInRail}
      onToggleGroupRailExpanded={toggleGroupRailExpanded}
      groupCodeToLabel={groupCodeToLabel}
      groupSelection={groupSelection}
      selectedYear={selectedYear}
      selectedMonth={selectedMonth}
      selectedDay={selectedDay}
      expandedYear={expandedYear}
      expandedMonth={expandedMonth}
      rootAllAssetsRowActive={rootAllAssetsRowActive}
      singleTreeRootRowActive={singleTreeRootRowActive}
      allScopeTree={allScopeTree}
      effectiveTree={effectiveTree}
      onSelectAllAssetsRoot={selectAllAssetsRoot}
      onSelectGroupFilterOnly={selectGroupFilterOnly}
      onFolderYearClick={handleFolderYearClick}
      onFolderMonthClick={handleFolderMonthClick}
      onFolderDaySelect={handleFolderDaySelect}
      onFolderYearClickForGroup={handleFolderYearClickForGroup}
      onFolderMonthClickForGroup={handleFolderMonthClickForGroup}
      onFolderDaySelectForGroup={handleFolderDaySelectForGroup}
    />
  );

  return { facetActiveCount, hasNarrowingFilters, activeFilterChips, contextPathSegments, assetGridEmptyListKind, assetGridEmptyStateHint, assetGridSection, rootAllAssetsRowActive, singleTreeRootRowActive, leftRailContent };
}
