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
import { type MouseEvent, useCallback, useEffect, useState } from 'react';

import { GROUP_SELECTION_ALL } from '@/features/assets/asset/components/asset-upload/AssetUploadWizard';
import { type AssetDetailPanelTabKey } from '@/features/assets/asset/components/AssetDetailsPanel';
import { type AssetFacetApprovalStatus, type AssetFacetFileType } from '@/features/assets/asset/components/AssetFacetFilterPanel';
import { parseTagsInput } from '@/features/assets/asset/lib/asset-metadata-ui';
import { assetsKeys } from '@/features/assets/asset/lib/query-keys';
import { getAssetById } from '@/features/assets/asset/services/assets';
import { type AssetResponse } from '@/features/assets/asset/types/asset';
import { confirmAction } from '@/shared/lib/confirm-action';

import {TreeDay, TreeYear } from './AssetsFolderTree';
import { runBulkDeleteSelected, saveAssetTagsBulkMode, saveAssetTagsReplaceMode } from './useAssetsPageEffects';
import { useAssetsPageState } from './useAssetsPageState';

export function useAssetsPageActions(state: ReturnType<typeof useAssetsPageState>) {
  const { groupSelection, setGroupSelection, setSelectedYear, setSelectedMonth, setSelectedDay, setPage, setFilterDraft, setFilterApplied, setDetailOpen, selectedAsset, setSelectedAsset, setDetailTab, selectedIds, setSelectedIds, setExpandedYear, setExpandedMonth, setExpandedGroupCodesInRail, push, queryClient, updateMutation, bulkDeleteMutation, bulkAddTagsMutation, bulkRemoveTagsMutation, canEdit, canDelete, updateQuery, syncDetailUrl, pushFolderToUrl, updateFilterDraft, selectedCount, selectedAssetInPage } = state;
  const openDetail = useCallback(
    (a: AssetResponse, tab: AssetDetailPanelTabKey = 'metadata') => {
      setSelectedAsset(a);
      setDetailOpen(true);
      setDetailTab(tab);
      syncDetailUrl(a.id, tab);
    },
    [syncDetailUrl, setDetailOpen, setDetailTab, setSelectedAsset],
  );

  const closeDetail = useCallback(() => {
    setDetailOpen(false);
    setSelectedAsset(null);
    setDetailTab('metadata');
    syncDetailUrl(null, 'metadata');
  }, [syncDetailUrl, setDetailOpen, setDetailTab, setSelectedAsset]);

  const onDetailTabChange = useCallback(
    (tab: AssetDetailPanelTabKey) => {
      setDetailTab(tab);
      if (selectedAsset != null) {
        syncDetailUrl(selectedAsset.id, tab);
      }
    },
    [selectedAsset, syncDetailUrl, setDetailTab],
  );

  const onRenditionReprocessSuccess = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: assetsKeys.root() });
    await queryClient.invalidateQueries({ queryKey: assetsKeys.facetsRoot() });
    const id = selectedAsset?.id;
    if (id == null) return;
    try {
      const updated = await getAssetById(id);
      setSelectedAsset(updated);
    } catch {
      // 목록 무효화만으로도 충분; 상세는 다음 조회 시 반영됨
    }
  }, [queryClient, selectedAsset?.id, setSelectedAsset]);

  /** 그리드/리스트 카드 클릭: 단일 선택 또는 Ctrl/Meta+클릭으로 토글 */
  const onAssetActivate = useCallback((e: MouseEvent, asset: AssetResponse) => {
    if (e.ctrlKey || e.metaKey) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(asset.id)) next.delete(asset.id);
        else next.add(asset.id);
        return next;
      });
    } else {
      setSelectedIds(new Set([asset.id]));
    }
  }, [setSelectedIds]);

  const onDeleteSelected = async () => {
    await runBulkDeleteSelected({
      canDelete,
      selectedCount,
      selectedIds,
      singleSelectedOriginalName: selectedAssetInPage?.originalName ?? null,
      bulkDeleteMutation,
      push,
      onClearSelection: () => {
        setSelectedIds(new Set());
      },
    });
  };

  const [tagsModalOpen, setTagsModalOpen] = useState(false);
  const [tagsText, setTagsText] = useState('');
  const [tagsEditMode, setTagsEditMode] = useState<
    'replace' | 'add' | 'remove'
  >('replace');

  useEffect(() => {
    if (!tagsModalOpen) return;
    if (selectedCount === 1 && selectedAssetInPage) {
      setTagsEditMode('replace');
      setTagsText((selectedAssetInPage.tags ?? []).join(', '));
    } else {
      setTagsEditMode('add');
      setTagsText('');
    }
  }, [selectedCount, tagsModalOpen, selectedAssetInPage]);

  const onSaveTags = async () => {
    if (!canEdit) {
      push({ title: '수정 권한이 없습니다.', variant: 'warning' });
      return;
    }
    if (selectedCount === 0) {
      push({
        title: '태그를 편집할 자산을 선택해 주세요.',
        variant: 'warning',
      });
      return;
    }

    if (
      selectedCount === 1 &&
      selectedAssetInPage &&
      tagsEditMode === 'replace'
    ) {
      if (!selectedAssetInPage.altText?.trim()) {
        push({
          title: 'alt_text가 비어 있어 태그를 저장할 수 없습니다.',
          variant: 'warning',
        });
        return;
      }
      const ok = await confirmAction(
        `태그를 저장하시겠습니까?\n파일: ${selectedAssetInPage.originalName}`,
      );
      if (!ok) return;
      await saveAssetTagsReplaceMode({
        push,
        selectedAssetInPage,
        tagsText,
        updateMutation,
        setTagsModalOpen,
      });
      return;
    }

    const tags = parseTagsInput(tagsText);
    if (tags.length === 0) {
      push({ title: '태그를 입력해 주세요.', variant: 'warning' });
      return;
    }
    const ids = Array.from(selectedIds);
    const opLabel = tagsEditMode === 'remove' ? '삭제' : '추가';
    const ok = await confirmAction(
      `선택한 자산 ${ids.length}개에 태그를 ${opLabel}하시겠습니까?\n태그: ${tags.join(', ')}`,
    );
    if (!ok) return;
    await saveAssetTagsBulkMode({
      push,
      tags,
      ids,
      tagsEditMode,
      bulkRemoveTagsMutation,
      bulkAddTagsMutation,
      setTagsModalOpen,
      opLabel,
    });
  };

  const handleFolderYearClick = (y: TreeYear) => {
    setExpandedYear(y.year);
    setSelectedYear(y.year);
    setSelectedMonth(null);
    setSelectedDay(null);
    setExpandedMonth(y.months.length > 0 ? (y.months.at(-1)?.month ?? '') : '');
    pushFolderToUrl(groupSelection, y.year, null, null);
  };

  const handleFolderMonthClick = (year: string, month: string) => {
    setExpandedMonth(month);
    setSelectedYear(year);
    setSelectedMonth(month);
    setSelectedDay(null);
    pushFolderToUrl(groupSelection, year, month, null);
  };

  const handleFolderDaySelect = (d: TreeDay) => {
    setSelectedYear(d.year);
    setSelectedMonth(d.month);
    setSelectedDay(d.day);
    pushFolderToUrl(groupSelection, d.year, d.month, d.day);
  };

  const selectAllAssetsRoot = useCallback(() => {
    setGroupSelection(GROUP_SELECTION_ALL);
    setSelectedYear(null);
    setSelectedMonth(null);
    setSelectedDay(null);
    pushFolderToUrl(GROUP_SELECTION_ALL, null, null, null);
  }, [pushFolderToUrl, setGroupSelection, setSelectedDay, setSelectedMonth, setSelectedYear]);

  const selectGroupFilterOnly = useCallback(
    (code: string) => {
      setGroupSelection(code);
      setSelectedYear(null);
      setSelectedMonth(null);
      setSelectedDay(null);
      pushFolderToUrl(code, null, null, null);
    },
    [pushFolderToUrl, setGroupSelection, setSelectedDay, setSelectedMonth, setSelectedYear],
  );

  const toggleGroupRailExpanded = (code: string) => {
    setExpandedGroupCodesInRail((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const handleFolderYearClickForGroup = (groupCode: string, y: TreeYear) => {
    setGroupSelection(groupCode);
    setExpandedYear(y.year);
    setSelectedYear(y.year);
    setSelectedMonth(null);
    setSelectedDay(null);
    setExpandedMonth(y.months.length > 0 ? (y.months.at(-1)?.month ?? '') : '');
    pushFolderToUrl(groupCode, y.year, null, null);
  };

  const handleFolderMonthClickForGroup = (
    groupCode: string,
    year: string,
    month: string,
  ) => {
    setGroupSelection(groupCode);
    setExpandedMonth(month);
    setSelectedYear(year);
    setSelectedMonth(month);
    setSelectedDay(null);
    pushFolderToUrl(groupCode, year, month, null);
  };

  const handleFolderDaySelectForGroup = (groupCode: string, d: TreeDay) => {
    setGroupSelection(groupCode);
    setSelectedYear(d.year);
    setSelectedMonth(d.month);
    setSelectedDay(d.day);
    pushFolderToUrl(groupCode, d.year, d.month, d.day);
  };

  const clearQuickFacetFilters = useCallback(() => {
    setFilterDraft((prev) => ({
      ...prev,
      mimeType: undefined,
      fileType: undefined,
      approvalStatus: undefined,
      uploadedDateFrom: undefined,
      uploadedDateTo: undefined,
      categoryId: undefined,
    }));
    setFilterApplied((prev) => ({
      ...prev,
      mimeType: undefined,
      fileType: undefined,
      approvalStatus: undefined,
      uploadedDateFrom: undefined,
      uploadedDateTo: undefined,
      categoryId: undefined,
    }));
    setPage(0);
    updateQuery({
      mimeType: undefined,
      fileType: undefined,
      approvalStatus: undefined,
      uploadedDateFrom: undefined,
      uploadedDateTo: undefined,
      categoryId: undefined,
    });
  }, [updateQuery, setFilterApplied, setFilterDraft, setPage]);

  const onDraftFacetApprovalChange = useCallback(
    (next: AssetFacetApprovalStatus) => {
      updateFilterDraft({ approvalStatus: next });
    },
    [updateFilterDraft],
  );

  const onDraftFacetFileTypeChange = useCallback(
    (next: AssetFacetFileType) => {
      updateFilterDraft({ fileType: next });
    },
    [updateFilterDraft],
  );

  const onDraftFacetMimeTypeChange = useCallback(
    (next: string | undefined) => {
      updateFilterDraft({ mimeType: next });
    },
    [updateFilterDraft],
  );

  const onDraftFacetUploadedDateRangeChange = useCallback(
    (from: string | undefined, to: string | undefined) => {
      updateFilterDraft({ uploadedDateFrom: from, uploadedDateTo: to });
    },
    [updateFilterDraft],
  );

  const onClearFacetDraftOnly = useCallback(() => {
    setFilterDraft((prev) => ({
      ...prev,
      mimeType: undefined,
      fileType: undefined,
      approvalStatus: undefined,
      uploadedDateFrom: undefined,
      uploadedDateTo: undefined,
    }));
  }, [setFilterDraft]);

  return { tagsModalOpen, setTagsModalOpen, tagsText, setTagsText, tagsEditMode, setTagsEditMode, openDetail, closeDetail, onDetailTabChange, onRenditionReprocessSuccess, onAssetActivate, onDeleteSelected, onSaveTags, handleFolderYearClick, handleFolderMonthClick, handleFolderDaySelect, selectAllAssetsRoot, selectGroupFilterOnly, toggleGroupRailExpanded, handleFolderYearClickForGroup, handleFolderMonthClickForGroup, handleFolderDaySelectForGroup, clearQuickFacetFilters, onDraftFacetApprovalChange, onDraftFacetFileTypeChange, onDraftFacetMimeTypeChange, onDraftFacetUploadedDateRangeChange, onClearFacetDraftOnly };
}
