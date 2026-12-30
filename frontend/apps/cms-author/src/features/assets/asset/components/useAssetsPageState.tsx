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
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import { fetchAssetCategories } from '@/features/assets/categories/services/asset-categories';
import type { AssetCategoryItem } from '@/features/assets/categories/types';
import { GROUP_SELECTION_ALL } from '@/features/assets/asset/components/asset-upload/AssetUploadWizard';
import { type AssetDetailPanelTabKey } from '@/features/assets/asset/components/AssetDetailsPanel';
import { type AssetListSortBy, type AssetListSortDir, type AssetListViewMode } from '@/features/assets/asset/components/AssetListDisplayOptions';
import { applyAssetListTreeParamsFromSearchParams, type AssetListSearchFilters, EMPTY_ASSET_LIST_SEARCH_FILTERS, readAssetListSearchFiltersFromSearchParams, type SearchParamsLike } from '@/features/assets/asset/components/assets-page/assets-page-helpers';
import { useAccessibleAssetGroups } from '@/features/assets/asset/hooks/useAccessibleAssetGroups';
import { useBulkAddAssetTags, useBulkDeleteAssets, useBulkRemoveAssetTags } from '@/features/assets/asset/hooks/useAssetBulk';
import { useAssetFacets } from '@/features/assets/asset/hooks/useAssetFacets';
import { useAssetFolders } from '@/features/assets/asset/hooks/useAssetFolders';
import { useAssets } from '@/features/assets/asset/hooks/useAssets';
import { useDeleteAsset } from '@/features/assets/asset/hooks/useDeleteAsset';
import { useDragMarqueeSelection } from '@/features/assets/asset/hooks/useDragMarqueeSelection';
import { useUpdateAsset } from '@/features/assets/asset/hooks/useUpdateAsset';
import { type AssetResponse } from '@/features/assets/asset/types/asset';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';
import { clampPageSize, type PageSizeOption } from '@/shared/lib/pagination';

import { buildGroupCodeToLabelMap, mergeQueryStringUpdates, replaceListUrlWithDetailParams } from './assets-page-filters';
import { buildEffectiveTree } from './AssetsFolderTree';
import { useAssetDetailFromUrlEffect, useSyncExpandedFolderTreeEffect } from './useAssetsPageEffects';

import { useQueryClient } from '@tanstack/react-query';

export function useAssetsPageState() {
  const queryClient = useQueryClient();
  const { session } = useRbacSession();
  const { push } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const safeSearchParams = useMemo<SearchParamsLike>(
    () => searchParams ?? new URLSearchParams(),
    [searchParams],
  );
  const deleteMutation = useDeleteAsset();
  const updateMutation = useUpdateAsset();
  const bulkDeleteMutation = useBulkDeleteAssets();
  const bulkAddTagsMutation = useBulkAddAssetTags();
  const bulkRemoveTagsMutation = useBulkRemoveAssetTags();

  const [uploadPanelOpen, setUploadPanelOpen] = useState(false);

  const accessibleGroupsQuery = useAccessibleAssetGroups();
  const accessibleCodes = accessibleGroupsQuery.data?.codes ?? [];
  const viewAllAllowed = accessibleGroupsQuery.data?.viewAllAllowed ?? false;
  const showGroupNodes = accessibleCodes.length > 1;
  const canCreate =
    canPermission(session, 'ASSET_EDIT', 'CREATE') ||
    canPermission(session, 'ASSET', 'CREATE');
  const canEdit =
    canPermission(session, 'ASSET_EDIT', 'UPDATE') ||
    canPermission(session, 'ASSET', 'UPDATE');
  const canDelete =
    canPermission(session, 'ASSET_TRASH', 'DELETE') ||
    canPermission(session, 'ASSET', 'DELETE');
  const canReadTrashNav = canPermission(session, 'ASSET_TRASH', 'READ');

  const [groupSelection, setGroupSelection] =
    useState<string>(GROUP_SELECTION_ALL);
  const [selectedYear, setSelectedYear] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<PageSizeOption>(20);

  const [filterDraft, setFilterDraft] = useState<AssetListSearchFilters>(
    EMPTY_ASSET_LIST_SEARCH_FILTERS,
  );
  const [filterApplied, setFilterApplied] = useState<AssetListSearchFilters>(
    EMPTY_ASSET_LIST_SEARCH_FILTERS,
  );
  const [assetCategories, setAssetCategories] = useState<
    readonly AssetCategoryItem[]
  >([]);
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetchAssetCategories();
        if (active && res.success && Array.isArray(res.data)) {
          setAssetCategories(res.data);
        }
      } catch {
        // 분류 목록을 못 불러와도 URL categoryId 필터 자체는 그대로 동작한다.
        if (active) setAssetCategories([]);
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  const appliedCategoryId = useMemo(() => {
    const raw = filterApplied.categoryId?.trim();
    if (raw == null || raw.length === 0) return undefined;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
  }, [filterApplied.categoryId]);
  const syncFromUrlKey = safeSearchParams.toString();
  useEffect(() => {
    const filters =
      readAssetListSearchFiltersFromSearchParams(safeSearchParams);
    setFilterDraft(filters);
    setFilterApplied(filters);
    applyAssetListTreeParamsFromSearchParams(safeSearchParams, {
      setGroupSelection,
      setSelectedYear,
      setSelectedMonth,
      setSelectedDay,
    });
    setPage(0);
  }, [syncFromUrlKey, safeSearchParams]);

  const updateQuery = useCallback(
    (next: Record<string, string | undefined>) => {
      const qs = mergeQueryStringUpdates(safeSearchParams, next);
      router.replace(qs.length > 0 ? `?${qs}` : '?', { scroll: false });
    },
    [router, safeSearchParams],
  );

  const syncDetailUrl = useCallback(
    (assetId: number | null, tab: AssetDetailPanelTabKey) => {
      const qs = replaceListUrlWithDetailParams(safeSearchParams, assetId, tab);
      router.replace(
        qs.length > 0 ? `/admin/assets/list?${qs}` : '/admin/assets/list',
        { scroll: false },
      );
    },
    [router, safeSearchParams],
  );

  const pushFolderToUrl = useCallback(
    (gs: string, y: string | null, m: string | null, d: string | null) => {
      const gc = showGroupNodes && gs !== GROUP_SELECTION_ALL ? gs : undefined;
      updateQuery({
        groupCode: gc,
        year: y ?? undefined,
        month: m ?? undefined,
        day: d ?? undefined,
      });
    },
    [showGroupNodes, updateQuery],
  );

  const updateFilterDraft = useCallback(
    (patch: Partial<AssetListSearchFilters>) => {
      setFilterDraft((prev) => ({ ...prev, ...patch }));
    },
    [],
  );

  const onSearchFilters = useCallback(() => {
    setFilterApplied(filterDraft);
    setPage(0);
    updateQuery({
      q: filterDraft.q.trim().length > 0 ? filterDraft.q.trim() : undefined,
      mimeType: filterDraft.mimeType,
      fileType: filterDraft.fileType,
      approvalStatus: filterDraft.approvalStatus,
      uploadedDateFrom: filterDraft.uploadedDateFrom,
      uploadedDateTo: filterDraft.uploadedDateTo,
      categoryId: filterDraft.categoryId,
    });
  }, [filterDraft, updateQuery]);

  const onResetFilters = useCallback(() => {
    setFilterDraft(EMPTY_ASSET_LIST_SEARCH_FILTERS);
    setFilterApplied(EMPTY_ASSET_LIST_SEARCH_FILTERS);
    setPage(0);
    updateQuery({
      q: undefined,
      mimeType: undefined,
      fileType: undefined,
      approvalStatus: undefined,
      uploadedDateFrom: undefined,
      uploadedDateTo: undefined,
      categoryId: undefined,
    });
  }, [updateQuery]);

  const onPageSizeChange = useCallback((next: number) => {
    setPage(0);
    setPageSize(clampPageSize(next));
  }, []);

  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<AssetResponse | null>(
    null,
  );
  const [detailTab, setDetailTab] =
    useState<AssetDetailPanelTabKey>('metadata');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [selectedIds, setSelectedIds] = useState<ReadonlySet<number>>(
    new Set(),
  );
  const selectedCount = selectedIds.size;

  const [viewMode, setViewMode] = useState<AssetListViewMode>('grid');

  const [sortBy, setSortBy] = useState<AssetListSortBy>('UPLOADED_DATE');
  const [sortDir, setSortDir] = useState<AssetListSortDir>('DESC');

  const onListHeaderSort = useCallback(
    (field: AssetListSortBy) => {
      if (sortBy === field) {
        setSortDir((d) => (d === 'ASC' ? 'DESC' : 'ASC'));
      } else {
        setSortBy(field);
        setSortDir(field === 'NAME' ? 'ASC' : 'DESC');
      }
    },
    [sortBy],
  );

  const foldersQuery = useAssetFolders();
  useToastQueryError(foldersQuery.error, {
    title: '폴더 트리를 불러오지 못했습니다',
  });

  const effectiveTree = useMemo(
    () => buildEffectiveTree(foldersQuery.data ?? [], groupSelection),
    [foldersQuery.data, groupSelection],
  );

  const allScopeTree = useMemo(
    () => buildEffectiveTree(foldersQuery.data ?? [], GROUP_SELECTION_ALL),
    [foldersQuery.data],
  );

  const groupCodeToLabel = useMemo(
    () =>
      buildGroupCodeToLabelMap(
        accessibleGroupsQuery.data,
        foldersQuery.data ?? [],
      ),
    [accessibleGroupsQuery.data, foldersQuery.data],
  );

  // 기본 펼침: 최신 year 기준으로 day/month 탐색 UX
  const [expandedYear, setExpandedYear] = useState<string>('');
  const [expandedMonth, setExpandedMonth] = useState<string>('');

  const [expandedGroupCodesInRail, setExpandedGroupCodesInRail] = useState<
    ReadonlySet<string>
  >(() => new Set());

  useSyncExpandedFolderTreeEffect(
    effectiveTree,
    setExpandedYear,
    setExpandedMonth,
  );

  const groupCodeParam: string | undefined =
    showGroupNodes && groupSelection !== GROUP_SELECTION_ALL
      ? groupSelection
      : undefined;

  const assetsQuery = useAssets({
    page,
    size: pageSize,
    groupCode: groupCodeParam,
    year: selectedYear ?? undefined,
    month: selectedMonth ?? undefined,
    day: selectedDay ?? undefined,
    q: filterApplied.q.trim().length > 0 ? filterApplied.q.trim() : undefined,
    mimeType: filterApplied.mimeType,
    fileType: filterApplied.fileType,
    approvalStatus: filterApplied.approvalStatus,
    uploadedDateFrom: filterApplied.uploadedDateFrom,
    uploadedDateTo: filterApplied.uploadedDateTo,
    categoryId: appliedCategoryId,
    sortBy,
    sortDir,
  });
  useToastQueryError(assetsQuery.error, {
    title: '자산 목록을 불러오지 못했습니다',
  });

  const facetsQuery = useAssetFacets({
    groupCode: groupCodeParam,
    year: selectedYear ?? undefined,
    month: selectedMonth ?? undefined,
    day: selectedDay ?? undefined,
    q: filterApplied.q.trim().length > 0 ? filterApplied.q.trim() : undefined,
    mimeType: filterApplied.mimeType,
    fileType: filterApplied.fileType,
    approvalStatus: filterApplied.approvalStatus,
    uploadedDateFrom: filterApplied.uploadedDateFrom,
    uploadedDateTo: filterApplied.uploadedDateTo,
    categoryId: appliedCategoryId,
  });
  useToastQueryError(facetsQuery.error, {
    title: 'facet을 불러오지 못했습니다',
  });

  const list = assetsQuery.data;
  const items = useMemo(() => list?.items ?? [], [list?.items]);
  const marqueeSelection = useDragMarqueeSelection({
    enabled: !assetsQuery.isLoading && items.length > 0,
    selectedIds,
    setSelectedIds,
  });
  const total = list?.total ?? 0;
  const totalPages = pageSize > 0 ? Math.ceil(total / pageSize) || 1 : 1;

  const selectedAssetInPage = useMemo(() => {
    if (selectedCount !== 1) return null;
    const only = [...selectedIds][0];
    return items.find((x) => x.id === only) ?? null;
  }, [items, selectedCount, selectedIds]);

  const assetIdFromUrl = useMemo(() => {
    const v = safeSearchParams.get('assetId');
    if (!v) return null;
    const n = Number.parseInt(v, 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  }, [safeSearchParams]);

  const panelFromUrl = safeSearchParams.get('panel');

  useAssetDetailFromUrlEffect({
    assetIdFromUrl,
    panelFromUrl,
    detailOpen,
    selectedAssetId: selectedAsset?.id,
    searchParams: safeSearchParams,
    router,
    push,
    setSelectedAsset,
    setDetailOpen,
    setDetailTab,
  });

  useEffect(() => {
    if (total === 0) {
      return;
    }
    if (page >= totalPages) {
      setPage(Math.max(0, totalPages - 1));
    }
  }, [total, totalPages, page]);

  useEffect(() => {
    // 필터/페이지가 바뀌면 선택 상태는 초기화한다(다른 컨텍스트의 자산에 실수로 액션 방지).
    setSelectedIds(new Set());
  }, [
    page,
    groupSelection,
    selectedYear,
    selectedMonth,
    selectedDay,
    filterApplied,
    sortBy,
    sortDir,
  ]);

  useEffect(() => {
    // 폴더 선택이 바뀌면 목록 페이지 리셋
    setPage(0);
  }, [
    groupSelection,
    selectedYear,
    selectedMonth,
    selectedDay,
    sortBy,
    sortDir,
  ]);

  useEffect(() => {
    const d = accessibleGroupsQuery.data;
    if (!d || !accessibleGroupsQuery.isSuccess) return;
    if (d.viewAllAllowed) return;
    if (d.codes.length <= 1) return;
    setGroupSelection((prev) =>
      prev === GROUP_SELECTION_ALL ? d.codes[0] : prev,
    );
  }, [accessibleGroupsQuery.data, accessibleGroupsQuery.isSuccess]);

  useEffect(() => {
    if (!showGroupNodes) return;
    if (groupSelection === GROUP_SELECTION_ALL) return;
    setExpandedGroupCodesInRail((prev) => {
      const next = new Set(prev);
      next.add(groupSelection);
      return next;
    });
  }, [showGroupNodes, groupSelection]);

  const onResetSelection = useCallback(() => {
    const d = accessibleGroupsQuery.data;
    const allowAll = d?.viewAllAllowed ?? false;
    const codes = d?.codes ?? [];
    const nextGs = allowAll
      ? GROUP_SELECTION_ALL
      : (codes[0] ?? GROUP_SELECTION_ALL);
    setGroupSelection(nextGs);
    setSelectedYear(null);
    setSelectedMonth(null);
    setSelectedDay(null);
    pushFolderToUrl(nextGs, null, null, null);
  }, [accessibleGroupsQuery.data, pushFolderToUrl]);

  useEffect(() => {
    if (safeSearchParams.get('upload') !== '1') {
      return;
    }
    setUploadPanelOpen(true);
    const next = new URLSearchParams(safeSearchParams.toString());
    next.delete('upload');
    const qs = next.toString();
    router.replace(
      qs.length > 0 ? `/admin/assets/list?${qs}` : '/admin/assets/list',
    );
  }, [router, safeSearchParams]);

  return { uploadPanelOpen, setUploadPanelOpen, groupSelection, setGroupSelection, selectedYear, setSelectedYear, selectedMonth, setSelectedMonth, selectedDay, setSelectedDay, page, setPage, pageSize, setPageSize, filterDraft, setFilterDraft, filterApplied, setFilterApplied, assetCategories, setAssetCategories, detailOpen, setDetailOpen, selectedAsset, setSelectedAsset, detailTab, setDetailTab, deleteOpen, setDeleteOpen, selectedIds, setSelectedIds, viewMode, setViewMode, sortBy, setSortBy, sortDir, setSortDir, expandedYear, setExpandedYear, expandedMonth, setExpandedMonth, expandedGroupCodesInRail, setExpandedGroupCodesInRail, session, push, queryClient, router, searchParams, safeSearchParams, deleteMutation, updateMutation, bulkDeleteMutation, bulkAddTagsMutation, bulkRemoveTagsMutation, accessibleGroupsQuery, accessibleCodes, viewAllAllowed, showGroupNodes, canCreate, canEdit, canDelete, canReadTrashNav, appliedCategoryId, syncFromUrlKey, updateQuery, syncDetailUrl, pushFolderToUrl, updateFilterDraft, onSearchFilters, onResetFilters, onPageSizeChange, selectedCount, onListHeaderSort, foldersQuery, effectiveTree, allScopeTree, groupCodeToLabel, groupCodeParam, assetsQuery, facetsQuery, list, items, marqueeSelection, total, totalPages, selectedAssetInPage, assetIdFromUrl, panelFromUrl, onResetSelection };
}
