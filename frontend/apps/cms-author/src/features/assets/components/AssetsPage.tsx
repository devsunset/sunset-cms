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
import {
  type MouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import { useSetAdminHeadingOverride } from '@/features/admin-layout/context/AdminHeadingOverrideContext';
import { fetchAssetCategories } from '@/features/assets/categories/services/asset-categories';
import type { AssetCategoryItem } from '@/features/assets/categories/types';
import {
  AssetUploadWizard,
  GROUP_SELECTION_ALL,
} from '@/features/assets/components/asset-upload/AssetUploadWizard';
import {
  type AssetDetailPanelTabKey,
  AssetDetailsPanel,
} from '@/features/assets/components/AssetDetailsPanel';
import {
  type AssetFacetApprovalStatus,
  type AssetFacetFileType,
  FacetFilterInner,
} from '@/features/assets/components/AssetFacetFilterPanel';
import {
  AssetListDisplayOptions,
  type AssetListSortBy,
  type AssetListSortDir,
  type AssetListViewMode,
} from '@/features/assets/components/AssetListDisplayOptions';
import {
  applyAssetListTreeParamsFromSearchParams,
  type AssetListSearchFilters,
  buildActiveFilterChips,
  buildContextPathSegments,
  EMPTY_ASSET_LIST_SEARCH_FILTERS,
  readAssetListSearchFiltersFromSearchParams,
  type SearchParamsLike,
  toInclusiveYmdOrUndefined,
  type UrlSyncApprovalStatus,
  type UrlSyncFileType,
} from '@/features/assets/components/assets-page/assetsPageHelpers';
import { AssetSelectionActionBar } from '@/features/assets/components/AssetSelectionActionBar';
import { AssetSingleSelectionOverlay } from '@/features/assets/components/AssetSingleSelectionOverlay';
import { DocumentTypeIcon } from '@/features/assets/components/DocumentTypeIcon';
import { formatBytes } from '@/features/assets/constants/asset-upload-policy';
import { ASSETS_LIST_COPYWRITING } from '@/features/assets/constants/assets-list-copywriting';
import { useAccessibleAssetGroups } from '@/features/assets/hooks/useAccessibleAssetGroups';
import {
  useBulkAddAssetTags,
  useBulkDeleteAssets,
  useBulkRemoveAssetTags,
} from '@/features/assets/hooks/useAssetBulk';
import { useAssetFacets } from '@/features/assets/hooks/useAssetFacets';
import { useAssetFolders } from '@/features/assets/hooks/useAssetFolders';
import { useAssets } from '@/features/assets/hooks/useAssets';
import { useDeleteAsset } from '@/features/assets/hooks/useDeleteAsset';
import { useDragMarqueeSelection } from '@/features/assets/hooks/useDragMarqueeSelection';
import { useUpdateAsset } from '@/features/assets/hooks/useUpdateAsset';
import { parseTagsInput } from '@/features/assets/lib/assetMetadataUi';
import { assetsKeys } from '@/features/assets/queryKeys';
import {
  type AssetAccessibleGroups,
  getAssetById,
} from '@/features/assets/services/assets';
import {
  type AssetFolderNodeResponse,
  type AssetResponse,
  type AssetUpdateRequest,
} from '@/features/assets/types/Asset';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import {
  SelectField as FilterSelectField,
  TextField as FilterTextField,
} from '@/shared/components/FilterControls';
import {
  PageSizeSearchRow,
  PaginationNumberBar,
  SystemGridToolbar,
} from '@/shared/components/ListPaging';
import { ModalShell } from '@/shared/components/ModalShell';
import { SystemFilterPanel } from '@/shared/components/SystemFilterPanel';
import { useToast } from '@/shared/components/toast/ToastProvider';
import {
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconPlus,
  IconRotateCcw,
  IconSave,
  IconTrash,
  IconX,
} from '@/shared/components/ui-icons';
import { useToastMutationError } from '@/shared/hooks/useToastMutationError';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';
import { confirmAction } from '@/shared/lib/confirm-action';
import { clampPageSize, type PageSizeOption } from '@/shared/lib/pagination';
import { codeLabel } from '@/shared/lib/status-labels';

import { Button, ErrorState, Input, Select, TableSkeleton } from '@sunset/ui';
import { useQueryClient } from '@tanstack/react-query';

type ToastVariant = 'success' | 'warning' | 'destructive';

const COUNT_BADGE_BASE =
  'inline-flex min-w-7 items-center justify-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600';
const COUNT_BADGE_ACTIVE = 'bg-blue-100 text-blue-700';

type ApprovalBadgeSpec = Readonly<{
  label: string;
  className: string;
  Icon: (p: Readonly<{ className?: string }>) => ReactNode;
}>;

function approvalBadgeSpec(
  statusRaw: string | null | undefined,
): ApprovalBadgeSpec {
  const s = (statusRaw ?? '').trim().toUpperCase();
  if (s === 'APPROVED') {
    return {
      label: '승인',
      className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
      Icon: (p) => <IconCheck className={p.className} />,
    };
  }
  if (s === 'SUBMITTED') {
    return {
      label: '상신',
      className: 'border-indigo-200 bg-indigo-50 text-indigo-700',
      Icon: (p) => <IconChevronUp className={p.className} />,
    };
  }
  if (s === 'REJECTED') {
    return {
      label: '반려',
      className: 'border-rose-200 bg-rose-50 text-rose-700',
      Icon: (p) => <IconX className={p.className} />,
    };
  }
  if (s === 'PENDING' || s === '') {
    return {
      label: '대기',
      className: 'border-slate-200 bg-slate-50 text-slate-700',
      Icon: (p) => <IconRotateCcw className={p.className} />,
    };
  }
  return {
    label: statusRaw?.trim() ? codeLabel(statusRaw) : '기타',
    className: 'border-slate-200 bg-white text-slate-700',
    Icon: (p) => <IconRotateCcw className={p.className} />,
  };
}

function ApprovalStatusBadge(
  props: Readonly<{ status: string | null | undefined; size?: 'sm' | 'xs' }>,
) {
  const spec = approvalBadgeSpec(props.status);
  const size = props.size ?? 'sm';
  const cls =
    size === 'xs' ? 'h-6 gap-1 px-2 text-[11px]' : 'h-7 gap-1.5 px-2.5 text-xs';
  return (
    <span
      className={`inline-flex items-center rounded-full border ${spec.className} ${cls} font-medium`}
      aria-label={`승인 상태: ${spec.label}`}
      title={props.status ?? undefined}
    >
      {spec.Icon({ className: size === 'xs' ? 'h-3.5 w-3.5' : 'h-4 w-4' })}
      <span>{spec.label}</span>
    </span>
  );
}

function buildGroupCodeToLabelMap(
  ag: AssetAccessibleGroups | null | undefined,
  folderNodes: readonly AssetFolderNodeResponse[],
): Map<string, string> {
  const m = new Map<string, string>();
  if (ag != null) {
    for (const g of ag.groups) {
      const label = g.name.trim().length > 0 ? g.name : g.code;
      m.set(g.code, label);
    }
  }
  for (const n of folderNodes) {
    const label = n.groupName.trim().length > 0 ? n.groupName : n.groupCode;
    m.set(n.groupCode, label);
  }
  return m;
}

function _computeSearchScopeDescription(
  showGroupNodes: boolean,
  viewAllAllowed: boolean,
  groupSelection: string,
  groupCodeToLabel: ReadonlyMap<string, string>,
  selectedYear: string | null,
  selectedMonth: string | null,
  selectedDay: string | null,
): string {
  const sc = ASSETS_LIST_COPYWRITING.search;
  if (showGroupNodes) {
    if (viewAllAllowed && groupSelection === GROUP_SELECTION_ALL) {
      if (
        selectedYear != null ||
        selectedMonth != null ||
        selectedDay != null
      ) {
        return sc.scopeAllGroupsWithDate;
      }
      return sc.scopeAllGroups;
    }
    const g = groupCodeToLabel.get(groupSelection) ?? groupSelection;
    return sc.scopeGroup(g);
  }
  return sc.scopeDefault;
}

function countFacetActiveFilters(input: {
  readonly approvalStatus: UrlSyncApprovalStatus;
  readonly fileType: UrlSyncFileType;
  readonly mimeType: string | undefined;
  readonly uploadedDateFrom: string | undefined;
  readonly uploadedDateTo: string | undefined;
  readonly categoryId: string | undefined;
}): number {
  let n = 0;
  if (input.approvalStatus != null) {
    n += 1;
  }
  if (input.fileType != null) {
    n += 1;
  }
  if (input.mimeType != null && input.mimeType.length > 0) {
    n += 1;
  }
  if (input.uploadedDateFrom != null || input.uploadedDateTo != null) {
    n += 1;
  }
  if (input.categoryId != null && input.categoryId.length > 0) {
    n += 1;
  }
  return n;
}

function computeHasNarrowingFilters(input: {
  readonly appliedQ: string;
  readonly mimeType: string | undefined;
  readonly fileType: UrlSyncFileType;
  readonly approvalStatus: UrlSyncApprovalStatus;
  readonly uploadedDateFrom: string | undefined;
  readonly uploadedDateTo: string | undefined;
  readonly categoryId: string | undefined;
  readonly selectedYear: string | null;
  readonly selectedMonth: string | null;
  readonly selectedDay: string | null;
  readonly showGroupNodes: boolean;
  readonly viewAllAllowed: boolean;
  readonly groupSelection: string;
}): boolean {
  return (
    input.appliedQ.trim().length > 0 ||
    input.mimeType != null ||
    input.fileType != null ||
    input.approvalStatus != null ||
    input.uploadedDateFrom != null ||
    input.uploadedDateTo != null ||
    (input.categoryId != null && input.categoryId.length > 0) ||
    input.selectedYear != null ||
    input.selectedMonth != null ||
    input.selectedDay != null ||
    (input.showGroupNodes &&
      input.viewAllAllowed &&
      input.groupSelection !== GROUP_SELECTION_ALL)
  );
}

function computeAssetGridEmptyListKind(
  isLoading: boolean,
  itemsLength: number,
  hasNarrowing: boolean,
): 'narrowed' | 'emptyLibrary' | undefined {
  if (isLoading || itemsLength > 0) {
    return undefined;
  }
  return hasNarrowing ? 'narrowed' : 'emptyLibrary';
}

function mergeQueryStringUpdates(
  searchParams: SearchParamsLike,
  next: Record<string, string | undefined>,
): string {
  const sp = new URLSearchParams(searchParams.toString());
  for (const [k, v] of Object.entries(next)) {
    if (v == null || v.trim().length === 0) {
      sp.delete(k);
    } else {
      sp.set(k, v.trim());
    }
  }
  return sp.toString();
}

function replaceListUrlWithDetailParams(
  searchParams: SearchParamsLike,
  assetId: number | null,
  tab: AssetDetailPanelTabKey,
): string {
  const sp = new URLSearchParams(searchParams.toString());
  if (assetId == null) {
    sp.delete('assetId');
    sp.delete('panel');
  } else {
    sp.set('assetId', String(assetId));
    if (tab === 'versions') {
      sp.set('panel', 'version');
    } else if (tab === 'compliance') {
      sp.set('panel', 'compliance');
    } else {
      sp.delete('panel');
    }
  }
  return sp.toString();
}

function useSyncExpandedFolderTreeEffect(
  effectiveTree: EffectiveTree,
  setExpandedYear: (y: string) => void,
  setExpandedMonth: (m: string) => void,
): void {
  useEffect(() => {
    const latest = effectiveTree.latestYear;
    if (!latest) {
      return;
    }
    setExpandedYear(latest);
    const latestMonths =
      effectiveTree.years.find((y) => y.year === latest)?.months ?? [];
    setExpandedMonth(
      latestMonths.length > 0 ? (latestMonths.at(-1)?.month ?? '') : '',
    );
  }, [
    effectiveTree.latestYear,
    effectiveTree.years,
    setExpandedMonth,
    setExpandedYear,
  ]);
}

function useAssetDetailFromUrlEffect(input: {
  readonly assetIdFromUrl: number | null;
  readonly panelFromUrl: string | null;
  readonly detailOpen: boolean;
  readonly selectedAssetId: number | undefined;
  readonly searchParams: SearchParamsLike;
  readonly router: ReturnType<typeof useRouter>;
  readonly push: (msg: {
    title: string;
    description?: string;
    variant: ToastVariant;
  }) => void;
  readonly setSelectedAsset: (a: AssetResponse) => void;
  readonly setDetailOpen: (v: boolean) => void;
  readonly setDetailTab: (t: AssetDetailPanelTabKey) => void;
}): void {
  useEffect(() => {
    if (input.assetIdFromUrl == null) {
      return;
    }
    if (input.detailOpen && input.selectedAssetId === input.assetIdFromUrl) {
      return;
    }

    let cancelled = false;
    void getAssetById(input.assetIdFromUrl)
      .then((a) => {
        if (cancelled) {
          return;
        }
        input.setSelectedAsset(a);
        input.setDetailOpen(true);
        if (input.panelFromUrl === 'version') {
          input.setDetailTab('versions');
        } else if (input.panelFromUrl === 'compliance') {
          input.setDetailTab('compliance');
        } else {
          input.setDetailTab('metadata');
        }
      })
      .catch((e) => {
        if (cancelled) {
          return;
        }
        input.push({
          title: '자산을 불러오지 못했습니다.',
          description: e instanceof Error ? e.message : undefined,
          variant: 'destructive',
        });
        const sp = new URLSearchParams(input.searchParams.toString());
        sp.delete('assetId');
        sp.delete('panel');
        const qs = sp.toString();
        input.router.replace(
          qs.length > 0 ? `/admin/assets/list?${qs}` : '/admin/assets/list',
          { scroll: false },
        );
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- input는 호출부에서 매 렌더 새 객체이므로 필드만 deps에 둔다
  }, [
    input.assetIdFromUrl,
    input.panelFromUrl,
    input.detailOpen,
    input.selectedAssetId,
    input.push,
    input.router,
    input.searchParams,
    input.setDetailOpen,
    input.setDetailTab,
    input.setSelectedAsset,
  ]);
}

async function runBulkDeleteSelected(input: {
  readonly canDelete: boolean;
  readonly selectedCount: number;
  readonly selectedIds: ReadonlySet<number>;
  /** 1개 선택 시 목록에서 알 수 있으면 파일명(내부 숫자 ID 대신 표시) */
  readonly singleSelectedOriginalName: string | null;
  readonly bulkDeleteMutation: {
    mutateAsync: (ids: number[]) => Promise<{
      failed?: readonly unknown[];
      succeededIds: readonly number[];
    }>;
  };
  readonly push: (msg: {
    title: string;
    description?: string;
    variant: ToastVariant;
  }) => void;
  readonly onClearSelection: () => void;
}): Promise<void> {
  if (!input.canDelete) {
    input.push({ title: '삭제 권한이 없습니다.', variant: 'warning' });
    return;
  }
  if (input.selectedCount === 0) {
    input.push({ title: '삭제할 자산을 선택해 주세요.', variant: 'warning' });
    return;
  }

  const singleName = input.singleSelectedOriginalName?.trim() ?? '';
  let deleteConfirmMessage: string;
  if (input.selectedCount === 1) {
    if (singleName.length > 0) {
      deleteConfirmMessage = `자산을 삭제(휴지통 이동)하시겠습니까?\n파일: ${singleName}`;
    } else {
      deleteConfirmMessage = '자산을 삭제(휴지통 이동)하시겠습니까?';
    }
  } else {
    deleteConfirmMessage = `선택한 자산 ${input.selectedCount}개를 삭제(휴지통 이동)하시겠습니까?\n이 작업은 휴지통에서 복구할 수 있습니다.`;
  }
  const ok = await confirmAction(deleteConfirmMessage);
  if (!ok) return;

  try {
    const res = await input.bulkDeleteMutation.mutateAsync(
      Array.from(input.selectedIds),
    );
    const failed = res.failed?.length ?? 0;
    if (failed > 0) {
      input.push({
        title: '일부 자산 삭제에 실패했습니다.',
        description: `성공 ${res.succeededIds.length}건 / 실패 ${failed}건`,
        variant: 'destructive',
      });
    } else {
      input.push({
        title: `삭제 완료 (${res.succeededIds.length}개)`,
        variant: 'success',
      });
    }
    input.onClearSelection();
  } catch (e) {
    input.push({
      title: '삭제에 실패했습니다.',
      description: e instanceof Error ? e.message : undefined,
      variant: 'destructive',
    });
  }
}

async function saveAssetTagsReplaceMode(input: {
  readonly push: (msg: {
    title: string;
    description?: string;
    variant: ToastVariant;
  }) => void;
  readonly selectedAssetInPage: AssetResponse;
  readonly tagsText: string;
  readonly updateMutation: {
    mutateAsync: (args: {
      id: number;
      body: AssetUpdateRequest;
    }) => Promise<unknown>;
  };
  readonly setTagsModalOpen: (open: boolean) => void;
}): Promise<void> {
  try {
    const body: AssetUpdateRequest = {
      altText: input.selectedAssetInPage.altText ?? '',
      tags: parseTagsInput(input.tagsText),
      title: input.selectedAssetInPage.title ?? undefined,
      description: input.selectedAssetInPage.description ?? undefined,
      checksumSha256: input.selectedAssetInPage.checksumSha256 ?? undefined,
      creatorTool: input.selectedAssetInPage.creatorTool ?? undefined,
    };
    await input.updateMutation.mutateAsync({
      id: input.selectedAssetInPage.id,
      body,
    });
    input.push({ title: '태그가 저장되었습니다.', variant: 'success' });
    input.setTagsModalOpen(false);
  } catch (e) {
    input.push({
      title: '태그 저장에 실패했습니다.',
      description: e instanceof Error ? e.message : undefined,
      variant: 'destructive',
    });
  }
}

async function saveAssetTagsBulkMode(input: {
  readonly push: (msg: {
    title: string;
    description?: string;
    variant: ToastVariant;
  }) => void;
  readonly tags: string[];
  readonly ids: number[];
  readonly tagsEditMode: 'replace' | 'add' | 'remove';
  readonly bulkRemoveTagsMutation: {
    mutateAsync: (args: { ids: number[]; tags: string[] }) => Promise<{
      failed?: readonly unknown[];
      succeededIds: readonly number[];
    }>;
  };
  readonly bulkAddTagsMutation: {
    mutateAsync: (args: { ids: number[]; tags: string[] }) => Promise<{
      failed?: readonly unknown[];
      succeededIds: readonly number[];
    }>;
  };
  readonly setTagsModalOpen: (open: boolean) => void;
  readonly opLabel: string;
}): Promise<void> {
  try {
    const res =
      input.tagsEditMode === 'remove'
        ? await input.bulkRemoveTagsMutation.mutateAsync({
            ids: input.ids,
            tags: input.tags,
          })
        : await input.bulkAddTagsMutation.mutateAsync({
            ids: input.ids,
            tags: input.tags,
          });
    const failed = res.failed?.length ?? 0;
    if (failed > 0) {
      input.push({
        title: `일부 자산 태그 ${input.opLabel}에 실패했습니다.`,
        description: `성공 ${res.succeededIds.length}건 / 실패 ${failed}건`,
        variant: 'destructive',
      });
    } else {
      input.push({
        title: `태그가 ${input.opLabel}되었습니다.`,
        variant: 'success',
      });
    }
    input.setTagsModalOpen(false);
  } catch (e) {
    input.push({
      title: `태그 ${input.opLabel}에 실패했습니다.`,
      description: e instanceof Error ? e.message : undefined,
      variant: 'destructive',
    });
  }
}

type TreeDay = { year: string; month: string; day: string; count: number };
type TreeMonth = { month: string; count: number; days: TreeDay[] };
type TreeYear = { year: string; count: number; months: TreeMonth[] };
type EffectiveTree = {
  years: TreeYear[];
  latestYear: string;
  latestMonth: string;
  total: number;
};

/** 폴더 API 노드(그룹×날짜×건수)를 연→월→일 트리로 합산. `GROUP_SELECTION_ALL`이면 전체 그룹 합침. */

function buildEffectiveTree(
  nodes: readonly AssetFolderNodeResponse[],
  groupSelection: string,
): EffectiveTree {
  const effectiveNodes =
    groupSelection === GROUP_SELECTION_ALL
      ? nodes
      : nodes.filter((n) => n.groupCode === groupSelection);

  const total = effectiveNodes.reduce((s, n) => s + (n.count ?? 0), 0);

  // year-month-day -> sum(count)
  const byYMD = new Map<string, TreeDay>();
  for (const n of effectiveNodes) {
    const key = `${n.year}-${n.month}-${n.day}`;
    const cur = byYMD.get(key);
    if (cur) {
      byYMD.set(key, { ...cur, count: cur.count + (n.count ?? 0) });
    } else {
      byYMD.set(key, {
        year: n.year,
        month: n.month,
        day: n.day,
        count: n.count ?? 0,
      });
    }
  }

  const yearsMap = new Map<string, Map<string, TreeDay[]>>();
  for (const d of byYMD.values()) {
    if (!yearsMap.has(d.year)) yearsMap.set(d.year, new Map());
    const m = yearsMap.get(d.year)!;
    if (!m.has(d.month)) m.set(d.month, []);
    m.get(d.month)!.push(d);
  }

  const years: TreeYear[] = [...yearsMap.entries()]
    .map(([year, monthsMap]) => {
      const months: TreeMonth[] = [...monthsMap.entries()].map(
        ([month, daysArr]) => {
          const days = [...daysArr].sort((a, b) =>
            (a.day ?? '').localeCompare(b.day ?? ''),
          );
          const monthCount = days.reduce((s, x) => s + x.count, 0);
          return { month, count: monthCount, days };
        },
      );

      months.sort((a, b) => a.month.localeCompare(b.month));
      const yearCount = months.reduce((s, m) => s + m.count, 0);
      return { year, count: yearCount, months };
    })
    .sort((a, b) => a.year.localeCompare(b.year));

  const lastYear = years.at(-1);
  const latestYear = lastYear?.year ?? '';
  const latestMonth =
    lastYear != null && lastYear.months.length > 0
      ? (lastYear.months.at(-1)?.month ?? '')
      : '';

  return { years, latestYear, latestMonth, total };
}

function FolderTreeDayButton({
  day,
  selected,
  onSelect,
}: Readonly<{
  day: TreeDay;
  selected: boolean;
  onSelect: (d: TreeDay) => void;
}>) {
  return (
    <button
      type="button"
      className={`flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-xs ${
        selected
          ? 'bg-blue-100 text-blue-700'
          : 'text-slate-600 hover:bg-slate-50'
      }`}
      onClick={() => onSelect(day)}
    >
      <span>{day.day}</span>
      <span className="text-[10px] text-slate-500">{day.count}</span>
    </button>
  );
}

function FolderTreeMonthsList({
  year,
  months,
  expandedMonth,
  selectedYear,
  selectedMonth,
  selectedDay,
  onMonthHeaderClick,
  onDaySelect,
}: Readonly<{
  year: string;
  months: TreeMonth[];
  expandedMonth: string;
  selectedYear: string | null;
  selectedMonth: string | null;
  selectedDay: string | null;
  onMonthHeaderClick: (year: string, month: string) => void;
  onDaySelect: (d: TreeDay) => void;
}>) {
  return (
    <>
      {months.map((m) => {
        const isExpanded = expandedMonth === m.month;
        return (
          <div key={m.month}>
            <button
              type="button"
              className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring ${
                isExpanded ? 'bg-slate-100' : 'hover:bg-slate-50'
              }`}
              onClick={() => onMonthHeaderClick(year, m.month)}
            >
              <span className="text-slate-700">{m.month}</span>
              <span
                className={`${COUNT_BADGE_BASE} ${isExpanded ? COUNT_BADGE_ACTIVE : ''}`}
              >
                {m.count}
              </span>
            </button>
            {isExpanded ? (
              <div className="mt-1 space-y-1 pl-2">
                {m.days.map((d) => (
                  <FolderTreeDayButton
                    key={`${d.year}-${d.month}-${d.day}`}
                    day={d}
                    selected={
                      selectedYear === d.year &&
                      selectedMonth === d.month &&
                      selectedDay === d.day
                    }
                    onSelect={onDaySelect}
                  />
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </>
  );
}

function FolderTreeYearsList({
  years,
  expandedYear,
  expandedMonth,
  selectedYear,
  selectedMonth,
  selectedDay,
  onYearClick,
  onMonthHeaderClick,
  onDaySelect,
}: Readonly<{
  years: TreeYear[];
  expandedYear: string;
  expandedMonth: string;
  selectedYear: string | null;
  selectedMonth: string | null;
  selectedDay: string | null;
  onYearClick: (y: TreeYear) => void;
  onMonthHeaderClick: (year: string, month: string) => void;
  onDaySelect: (d: TreeDay) => void;
}>) {
  return (
    <>
      {years.map((y) => (
        <div key={y.year} className="mt-2">
          <button
            type="button"
            className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring ${
              expandedYear === y.year ? 'bg-slate-50' : 'hover:bg-slate-50'
            }`}
            onClick={() => onYearClick(y)}
          >
            <span className="font-medium">{y.year}</span>
            <span
              className={`${COUNT_BADGE_BASE} ${expandedYear === y.year ? COUNT_BADGE_ACTIVE : ''}`}
            >
              {y.count}
            </span>
          </button>

          {expandedYear === y.year ? (
            <div className="mt-1 space-y-1 pl-2">
              <FolderTreeMonthsList
                year={y.year}
                months={y.months}
                expandedMonth={expandedMonth}
                selectedYear={selectedYear}
                selectedMonth={selectedMonth}
                selectedDay={selectedDay}
                onMonthHeaderClick={onMonthHeaderClick}
                onDaySelect={onDaySelect}
              />
            </div>
          ) : null}
        </div>
      ))}
    </>
  );
}

// --- 그리드 카드: 이미지는 렌디션 URL, 그 외 MIME은 DocumentTypeIcon ---

function AssetCard({
  asset,
  selected,
  onAssetActivate,
  suppressOpenClick = false,
  showSingleOverlay,
  onOpenDetailsFromCard,
  onDeleteSelectedForCard,
}: Readonly<{
  asset: AssetResponse;
  selected: boolean;
  onAssetActivate: (e: MouseEvent, asset: AssetResponse) => void;
  /** 마퀴 드래그 직후 클릭 오동작 방지 */
  suppressOpenClick?: boolean;
  showSingleOverlay: boolean;
  onOpenDetailsFromCard: () => void;
  onDeleteSelectedForCard: () => void | Promise<void>;
}>) {
  const mimeLower = (asset.mimeType ?? '').toLowerCase();
  const isImage = mimeLower.startsWith('image/');
  const [previewTier, setPreviewTier] = useState<
    'rendition' | 'original' | 'failed'
  >('rendition');

  useEffect(() => {
    setPreviewTier('rendition');
  }, [asset.id, asset.mimeType]);

  const uploadWebpVariant = (() => {
    const raw = asset.technicalMetadata?.derivatives;
    if (!Array.isArray(raw)) return null;
    const pickVariantByKey = (
      predicate: (key: string) => boolean,
    ): string | null => {
      for (const item of raw) {
        if (typeof item !== 'object' || item === null) continue;
        const rec = item as { key?: unknown };
        if (typeof rec.key !== 'string' || !rec.key.includes('/')) continue;
        if (!predicate(rec.key)) continue;
        const last = rec.key.split('/').pop();
        if (last != null && last.length > 0) return last;
      }
      return null;
    };
    const thumbWebp = pickVariantByKey((k) => k.endsWith('/thumbnail.webp'));
    if (thumbWebp) return thumbWebp;
    const thumbJpg = pickVariantByKey((k) => k.endsWith('/thumbnail.jpg'));
    if (thumbJpg) return thumbJpg;
    for (const item of raw) {
      if (typeof item !== 'object' || item === null) continue;
      const rec = item as { kind?: unknown; key?: unknown };
      if (
        rec.kind === 'upload_webp' &&
        typeof rec.key === 'string' &&
        rec.key.includes('/')
      ) {
        const last = rec.key.split('/').pop();
        if (last != null && last.length > 0) return last;
      }
    }
    return null;
  })();

  const cardSizes = '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw';
  const webpThumbUrl =
    uploadWebpVariant == null
      ? null
      : `/api/admin/assets/${asset.id}/renditions/${encodeURIComponent(uploadWebpVariant)}`;

  return (
    <div className="group relative w-full">
      <button
        type="button"
        className={`relative w-full cursor-pointer rounded-xl border border-slate-200/80 bg-white p-3 text-left shadow-sm outline-none transition hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring ${
          selected ? 'ring-2 ring-blue-200' : ''
        }`}
        data-asset-id={asset.id}
        aria-label={`자산 선택: ${asset.title?.trim() ? asset.title : asset.originalName}`}
        disabled={suppressOpenClick}
        onClick={(e) => {
          if (suppressOpenClick) return;
          onAssetActivate(e, asset);
        }}
      >
        <div className="relative isolate overflow-hidden rounded-lg bg-slate-50">
          {/* 미디어는 z-0, 오버레이는 별도 층 — 선택/포커스 링이 있어도 배지 SVG가 이미지 아래로 깔리지 않게 함 */}
          <div className="relative z-0">
            {isImage && previewTier !== 'failed' ? (
              <picture>
                {webpThumbUrl == null ? null : (
                  <source
                    type="image/webp"
                    srcSet={webpThumbUrl}
                    sizes={cardSizes}
                  />
                )}
                {/* 세션 쿠키 기반 /api/admin/assets/... 프록시(302) 경로 — next/image 도메인 설정보다 단순 */}
                <img
                  src={
                    previewTier === 'rendition' && webpThumbUrl != null
                      ? webpThumbUrl
                      : `/api/admin/assets/${asset.id}/original`
                  }
                  alt=""
                  aria-hidden="true"
                  className="h-36 w-full object-cover text-transparent"
                  loading="lazy"
                  onError={() => {
                    if (previewTier === 'rendition') setPreviewTier('original');
                    else if (previewTier === 'original')
                      setPreviewTier('failed');
                  }}
                />
              </picture>
            ) : (
              <DocumentTypeIcon
                mimeType={asset.mimeType}
                aria-label={asset.altText ?? asset.title ?? asset.originalName}
              />
            )}
          </div>
          <div className="pointer-events-none absolute inset-0 z-10">
            <div className="absolute left-2 top-2 rounded-md bg-background/90 px-2 py-0.5 text-[11px] font-medium text-slate-700 shadow-sm ring-1 ring-black/10">
              {asset.uploadedDate}
            </div>
            <div className="absolute right-2 top-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
              <ApprovalStatusBadge status={asset.approvalStatus} size="xs" />
            </div>
          </div>
        </div>

        <div className="mt-3 text-left">
          <h2
            className="truncate text-sm font-medium"
            title={asset.title?.trim() ? asset.title : asset.originalName}
          >
            {asset.title?.trim() ? asset.title : asset.originalName}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {formatBytes(asset.fileSize)}
          </p>
        </div>
      </button>
      <AssetSingleSelectionOverlay
        variant="card"
        asset={asset}
        show={showSingleOverlay}
        onOpenDetails={onOpenDetailsFromCard}
        onDelete={onDeleteSelectedForCard}
      />
    </div>
  );
}

function AssetListLoadingSkeleton() {
  return (
    <div
      className="space-y-2"
      aria-busy="true"
      aria-label="자산 목록을 불러오는 중"
    >
      {['a', 'b', 'c', 'd', 'e', 'f'].map((k) => (
        <div key={k} className="h-12 animate-pulse rounded-lg bg-slate-100" />
      ))}
    </div>
  );
}

function AssetGridLoadingSkeleton() {
  return (
    <div
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      aria-busy="true"
      aria-label="자산 목록을 불러오는 중"
    >
      {['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((k) => (
        <div
          key={k}
          className="overflow-hidden rounded-xl border border-slate-100 bg-white shadow-sm"
        >
          <div className="h-36 animate-pulse bg-slate-100" />
          <div className="space-y-2 p-3">
            <div className="h-3 w-[85%] animate-pulse rounded bg-slate-100" />
            <div className="h-3 w-[45%] animate-pulse rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * 리스트 헤더 그리드 — `AssetListRow` 본문과 동일한 트랙.
 * - 제목: 가변(1fr). 나머지는 짧은 값 위주로 폭 최소화.
 * - MIME / 용량 / 업로드일 / 승인 / 처리: 대략적 최대 길이에 맞춘 고정 트랙(말줄임은 셀에서 처리).
 */
const ASSET_LIST_ROW_GRID_CLASS =
  'grid grid-cols-[minmax(0,1fr)_minmax(0,6.5rem)_5.25rem_7rem_7.5rem_7rem] items-center gap-x-1.5 gap-y-0';

/** 리스트 헤더 행 — 데이터 행(`AssetListRow`의 `pl-3`·`py-2`)과 동일한 안쪽 여백으로 열 정렬 */
const ASSET_LIST_HEADER_ROW_CLASS = 'pl-3 pr-3 py-2';

function AssetListSortableColumnHeader({
  label,
  field,
  sortBy,
  sortDir,
  onSort,
  align = 'start',
}: Readonly<{
  label: string;
  field: AssetListSortBy;
  sortBy: AssetListSortBy;
  sortDir: AssetListSortDir;
  onSort: (f: AssetListSortBy) => void;
  /** 용량 등 숫자 열은 헤더도 값과 같이 우측 정렬 */
  align?: 'start' | 'end';
}>) {
  const active = sortBy === field;
  const justify = align === 'end' ? 'justify-end' : 'justify-start';
  const textAlign = align === 'end' ? 'text-right' : 'text-left';
  let sortStateLabel = '정렬 없음';
  if (active) {
    sortStateLabel = sortDir === 'ASC' ? '오름차순' : '내림차순';
  }

  return (
    <div className={`flex min-h-8 min-w-0 items-center ${justify}`}>
      <button
        type="button"
        className={`flex h-8 w-full min-w-0 items-center gap-0.5 rounded px-0.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${justify} ${textAlign}`}
        onClick={() => onSort(field)}
        aria-label={`${label} 정렬 (${sortStateLabel})`}
      >
        <span className="truncate" title={label}>{label}</span>
        {active ? (
          <span className="shrink-0 tabular-nums text-slate-800" aria-hidden>
            {sortDir === 'ASC' ? '↑' : '↓'}
          </span>
        ) : null}
      </button>
    </div>
  );
}

function renderAssetGridSection(params: {
  isLoading: boolean;
  items: readonly AssetResponse[];
  viewMode: AssetListViewMode;
  selectedIds: ReadonlySet<number>;
  selectedCount: number;
  onAssetActivate: (e: MouseEvent, asset: AssetResponse) => void;
  suppressOpenClick: boolean;
  openDetail: (asset: AssetResponse) => void;
  onDeleteSelected: () => void | Promise<void>;
  sortBy: AssetListSortBy;
  sortDir: AssetListSortDir;
  onListHeaderSort: (field: AssetListSortBy) => void;
  emptyListKind?: 'narrowed' | 'emptyLibrary';
  emptyStateHint?: ReactNode;
}): ReactNode {
  if (params.isLoading) {
    return params.viewMode === 'list' ? (
      <AssetListLoadingSkeleton />
    ) : (
      <AssetGridLoadingSkeleton />
    );
  }
  if (params.items.length === 0) {
    const narrowed = params.emptyListKind === 'narrowed';
    const empty = ASSETS_LIST_COPYWRITING.empty;
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-white/80 px-6 py-12 text-center text-sm text-slate-500">
        <p className="font-medium text-slate-700">
          {narrowed ? empty.noMatchesTitle : empty.libraryEmptyTitle}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {narrowed ? empty.noMatchesSubtitle : empty.libraryEmptySubtitle}
        </p>
        {params.emptyStateHint ? (
          <div className="mt-4">{params.emptyStateHint}</div>
        ) : null}
      </div>
    );
  }
  if (params.viewMode === 'list') {
    return (
      <div className="space-y-2">
        <div
          className={`${ASSET_LIST_ROW_GRID_CLASS} ${ASSET_LIST_HEADER_ROW_CLASS} min-w-0`}
        >
          <AssetListSortableColumnHeader
            label="제목"
            field="NAME"
            sortBy={params.sortBy}
            sortDir={params.sortDir}
            onSort={params.onListHeaderSort}
          />
          <div className="flex min-h-8 min-w-0 items-center truncate text-xs font-medium text-slate-500">
            MIME
          </div>
          <AssetListSortableColumnHeader
            label="용량"
            field="FILE_SIZE"
            sortBy={params.sortBy}
            sortDir={params.sortDir}
            onSort={params.onListHeaderSort}
            align="end"
          />
          <AssetListSortableColumnHeader
            label="업로드일"
            field="UPLOADED_DATE"
            sortBy={params.sortBy}
            sortDir={params.sortDir}
            onSort={params.onListHeaderSort}
          />
          <div className="flex min-h-8 min-w-0 items-center truncate text-xs font-medium text-slate-500">
            승인
          </div>
          <div className="flex min-h-8 min-w-0 items-center truncate text-xs font-medium text-slate-500">
            처리
          </div>
        </div>
        <div className="space-y-1">
          {params.items.map((a) => (
            <AssetListRow
              key={a.id}
              asset={a}
              selected={params.selectedIds.has(a.id)}
              onAssetActivate={params.onAssetActivate}
              suppressOpenClick={params.suppressOpenClick}
              showSingleOverlay={
                params.selectedCount === 1 && params.selectedIds.has(a.id)
              }
              onOpenDetailsFromRow={() => params.openDetail(a)}
              onDeleteSelectedForRow={() => params.onDeleteSelected()}
            />
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {params.items.map((a) => (
        <AssetCard
          key={a.id}
          asset={a}
          selected={params.selectedIds.has(a.id)}
          onAssetActivate={params.onAssetActivate}
          suppressOpenClick={params.suppressOpenClick}
          showSingleOverlay={
            params.selectedCount === 1 && params.selectedIds.has(a.id)
          }
          onOpenDetailsFromCard={() => params.openDetail(a)}
          onDeleteSelectedForCard={() => params.onDeleteSelected()}
        />
      ))}
    </div>
  );
}

function AssetListRow({
  asset,
  selected,
  onAssetActivate,
  suppressOpenClick = false,
  showSingleOverlay,
  onOpenDetailsFromRow,
  onDeleteSelectedForRow,
}: Readonly<{
  asset: AssetResponse;
  selected: boolean;
  onAssetActivate: (e: MouseEvent, asset: AssetResponse) => void;
  suppressOpenClick?: boolean;
  showSingleOverlay: boolean;
  onOpenDetailsFromRow: () => void;
  onDeleteSelectedForRow: () => void | Promise<void>;
}>) {
  const title = asset.title?.trim() ? asset.title : asset.originalName;
  const processing = asset.processingState
    ? codeLabel(asset.processingState)
    : '—';

  return (
    <div className="relative w-full">
      <button
        type="button"
        className={`relative w-full cursor-pointer overflow-hidden rounded-lg border border-slate-200/80 bg-white py-2 pl-3 text-left shadow-sm outline-none transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring ${
          selected ? 'ring-2 ring-blue-200' : ''
        } ${showSingleOverlay ? 'pr-[11rem]' : 'pr-3'}`}
        data-asset-id={asset.id}
        aria-label={`자산 선택: ${title}`}
        disabled={suppressOpenClick}
        onClick={(e) => {
          if (suppressOpenClick) return;
          onAssetActivate(e, asset);
        }}
      >
        <div className={`${ASSET_LIST_ROW_GRID_CLASS} min-w-0 pr-0`}>
          <div className="flex min-h-8 min-w-0 items-center overflow-hidden">
            <span
              className="block w-full truncate text-sm font-medium leading-tight text-slate-900"
              title={title}
            >
              {title}
            </span>
          </div>
          <div
            className="flex min-h-8 min-w-0 items-center truncate whitespace-nowrap text-xs text-slate-600"
            title={asset.mimeType}
          >
            {asset.mimeType}
          </div>
          <div
            className="flex min-h-8 min-w-0 items-center justify-end truncate whitespace-nowrap text-right text-xs tabular-nums text-slate-600"
            title={formatBytes(asset.fileSize)}
          >
            {formatBytes(asset.fileSize)}
          </div>
          <div
            className="flex min-h-8 min-w-0 items-center truncate whitespace-nowrap text-xs tabular-nums text-slate-600"
            title={asset.uploadedDate}
          >
            {asset.uploadedDate}
          </div>
          <div className="flex min-h-8 min-w-0 items-center truncate text-xs text-slate-700">
            <ApprovalStatusBadge status={asset.approvalStatus} size="xs" />
          </div>
          <div
            className="flex min-h-8 min-w-0 items-center truncate whitespace-nowrap text-xs text-slate-700"
            title={asset.processingState ?? undefined}
          >
            {processing}
          </div>
        </div>
      </button>
      <AssetSingleSelectionOverlay
        variant="row"
        asset={asset}
        show={showSingleOverlay}
        onOpenDetails={onOpenDetailsFromRow}
        onDelete={onDeleteSelectedForRow}
      />
    </div>
  );
}

function AssetDeleteConfirmModal({
  open,
  asset,
  onClose,
  onDeleted,
}: Readonly<{
  open: boolean;
  asset: AssetResponse | null;
  onClose: () => void;
  onDeleted: () => void;
}>) {
  const deleteMutation = useDeleteAsset();
  const { push } = useToast();

  const isError = deleteMutation.isError;
  useToastMutationError(isError, deleteMutation.error, {
    title: '삭제에 실패했습니다',
  });

  if (!open || asset == null) return null;

  return (
    <ModalShell
      open={open}
      ariaLabelledBy="asset-delete-title"
      onClose={onClose}
      innerClassName="w-[min(100vw-2rem,26rem)]"
    >
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
        <h2
          id="asset-delete-title"
          className="text-base font-semibold text-slate-900"
        >
          자산 삭제
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          <span className="font-medium text-slate-800">
            {asset.originalName}
          </span>{' '}
          을(를) 삭제합니다. 되돌릴 수 없습니다.
        </p>

        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            className="rounded-lg"
            onClick={onClose}
            disabled={deleteMutation.isPending}
          >
            <IconX className="mr-1 h-4 w-4" aria-hidden />
            취소
          </Button>
          <Button
            variant="destructive"
            size="sm"
            className="rounded-lg"
            disabled={deleteMutation.isPending}
            onClick={() =>
              deleteMutation.mutate(asset.id, {
                onSuccess: () => {
                  push({ title: '삭제 완료', variant: 'success' });
                  onClose();
                  onDeleted();
                },
              })
            }
          >
            <IconTrash className="mr-1 h-4 w-4" aria-hidden />
            {deleteMutation.isPending ? '삭제 중…' : '삭제'}
          </Button>
        </div>
      </div>
    </ModalShell>
  );
}

function AssetGridEmptyStateHintView(
  props: Readonly<{
    isLoading: boolean;
    itemsLength: number;
    hasNarrowingFilters: boolean;
    canCreate: boolean;
    onQuickReset: () => void;
    onFullReset: () => void;
    onOpenUpload: () => void;
  }>,
) {
  if (props.isLoading || props.itemsLength > 0) {
    return null;
  }
  if (props.hasNarrowingFilters) {
    return (
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-lg"
          onClick={props.onQuickReset}
        >
          <IconRotateCcw className="mr-1 h-4 w-4" aria-hidden />
          {ASSETS_LIST_COPYWRITING.filterReset.quickOnly}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-lg"
          onClick={props.onFullReset}
        >
          <IconRotateCcw className="mr-1 h-4 w-4" aria-hidden />
          {ASSETS_LIST_COPYWRITING.filterReset.fullReset}
        </Button>
      </div>
    );
  }
  if (props.canCreate) {
    return (
      <Button
        size="sm"
        className="rounded-lg"
        type="button"
        onClick={props.onOpenUpload}
      >
        <IconPlus className="mr-1 h-4 w-4" aria-hidden />
        {ASSETS_LIST_COPYWRITING.empty.firstAssetCta}
      </Button>
    );
  }
  return null;
}

function AssetsPageStorageRail(
  props: Readonly<{
    onResetSelection: () => void;
    showGroupNodes: boolean;
    viewAllAllowed: boolean;
    accessibleCodes: readonly string[];
    foldersData: readonly AssetFolderNodeResponse[];
    expandedGroupCodesInRail: ReadonlySet<string>;
    onToggleGroupRailExpanded: (code: string) => void;
    groupCodeToLabel: ReadonlyMap<string, string>;
    groupSelection: string;
    selectedYear: string | null;
    selectedMonth: string | null;
    selectedDay: string | null;
    expandedYear: string;
    expandedMonth: string;
    rootAllAssetsRowActive: boolean;
    singleTreeRootRowActive: boolean;
    allScopeTree: EffectiveTree;
    effectiveTree: EffectiveTree;
    onSelectAllAssetsRoot: () => void;
    onSelectGroupFilterOnly: (code: string) => void;
    onFolderYearClick: (y: TreeYear) => void;
    onFolderMonthClick: (year: string, month: string) => void;
    onFolderDaySelect: (d: TreeDay) => void;
    onFolderYearClickForGroup: (groupCode: string, y: TreeYear) => void;
    onFolderMonthClickForGroup: (
      groupCode: string,
      year: string,
      month: string,
    ) => void;
    onFolderDaySelectForGroup: (groupCode: string, d: TreeDay) => void;
  }>,
) {
  return (
    <aside className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-slate-900">
            저장소
          </h3>
          {ASSETS_LIST_COPYWRITING.railStorage.intro.length > 0 ? (
            <p className="mt-0.5 text-[11px] text-slate-500">
              {ASSETS_LIST_COPYWRITING.railStorage.intro}
            </p>
          ) : null}
        </div>
        <Button
          variant="outline"
          size="sm"
          className="shrink-0 rounded-lg px-3"
          onClick={props.onResetSelection}
        >
          <IconRotateCcw className="mr-1 h-4 w-4" aria-hidden />
          전체
        </Button>
      </div>

      <div className="space-y-1">
        {props.showGroupNodes ? (
          <>
            {props.viewAllAllowed ? (
              <button
                type="button"
                onClick={() => {
                  props.onSelectAllAssetsRoot();
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-ring ${
                  props.rootAllAssetsRowActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-800 hover:bg-slate-50'
                }`}
              >
                <span>전체 자산</span>
                <span
                  className={`${COUNT_BADGE_BASE} ${props.rootAllAssetsRowActive ? COUNT_BADGE_ACTIVE : ''}`}
                >
                  {props.allScopeTree.total}
                </span>
              </button>
            ) : null}

            {props.accessibleCodes.map((code) => {
              const treeForGroup = buildEffectiveTree(props.foldersData, code);
              const railExpanded = props.expandedGroupCodesInRail.has(code);
              const label = props.groupCodeToLabel.get(code) ?? code;
              const groupRowActive =
                props.groupSelection === code &&
                props.selectedYear == null &&
                props.selectedMonth == null &&
                props.selectedDay == null;
              return (
                <div
                  key={code}
                  className="mt-2 border-t border-slate-100 pt-2 first:mt-0 first:border-t-0 first:pt-0"
                >
                  <div className="flex min-w-0 items-start gap-1">
                    <button
                      type="button"
                      className="mt-1 shrink-0 rounded-md p-1 text-slate-500 outline-none transition hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-ring"
                      aria-expanded={railExpanded}
                      aria-label={
                        railExpanded
                          ? `${label} 하위 날짜 접기`
                          : `${label} 하위 날짜 펼치기`
                      }
                      onClick={() => {
                        props.onToggleGroupRailExpanded(code);
                      }}
                    >
                      <IconChevronDown
                        className={`h-4 w-4 transition-transform ${railExpanded ? 'rotate-0' : '-rotate-90'}`}
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      className={`flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-ring ${
                        groupRowActive
                          ? 'bg-blue-50 text-blue-700'
                          : 'text-slate-800 hover:bg-slate-50'
                      }`}
                      onClick={() => {
                        props.onSelectGroupFilterOnly(code);
                      }}
                    >
                      <span className="truncate font-medium" title={label}>{label}</span>
                      <span
                        className={`${COUNT_BADGE_BASE} ${groupRowActive ? COUNT_BADGE_ACTIVE : ''}`}
                      >
                        {treeForGroup.total}
                      </span>
                    </button>
                  </div>
                  {railExpanded ? (
                    <div className="mt-1 pl-6">
                      <FolderTreeYearsList
                        years={treeForGroup.years}
                        expandedYear={props.expandedYear}
                        expandedMonth={props.expandedMonth}
                        selectedYear={props.selectedYear}
                        selectedMonth={props.selectedMonth}
                        selectedDay={props.selectedDay}
                        onYearClick={(y) => {
                          props.onFolderYearClickForGroup(code, y);
                        }}
                        onMonthHeaderClick={(year, month) => {
                          props.onFolderMonthClickForGroup(code, year, month);
                        }}
                        onDaySelect={(d) => {
                          props.onFolderDaySelectForGroup(code, d);
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              );
            })}
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={props.onResetSelection}
              className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-ring ${
                props.singleTreeRootRowActive
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-800 hover:bg-slate-50'
              }`}
            >
              <span>전체 자산</span>
              <span
                className={`${COUNT_BADGE_BASE} ${props.singleTreeRootRowActive ? COUNT_BADGE_ACTIVE : ''}`}
              >
                {props.effectiveTree.total}
              </span>
            </button>

            <FolderTreeYearsList
              years={props.effectiveTree.years}
              expandedYear={props.expandedYear}
              expandedMonth={props.expandedMonth}
              selectedYear={props.selectedYear}
              selectedMonth={props.selectedMonth}
              selectedDay={props.selectedDay}
              onYearClick={props.onFolderYearClick}
              onMonthHeaderClick={props.onFolderMonthClick}
              onDaySelect={props.onFolderDaySelect}
            />
          </>
        )}
      </div>
    </aside>
  );
}

// ==================== 페이지 본문: 상태 · React Query · 레이아웃 ====================

export default function AssetsPage() {
  return <AssetsPageMain />;
}

function useAssetsPageMainModel() {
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

  const openDetail = useCallback(
    (a: AssetResponse, tab: AssetDetailPanelTabKey = 'metadata') => {
      setSelectedAsset(a);
      setDetailOpen(true);
      setDetailTab(tab);
      syncDetailUrl(a.id, tab);
    },
    [syncDetailUrl],
  );

  const closeDetail = useCallback(() => {
    setDetailOpen(false);
    setSelectedAsset(null);
    setDetailTab('metadata');
    syncDetailUrl(null, 'metadata');
  }, [syncDetailUrl]);

  const onDetailTabChange = useCallback(
    (tab: AssetDetailPanelTabKey) => {
      setDetailTab(tab);
      if (selectedAsset != null) {
        syncDetailUrl(selectedAsset.id, tab);
      }
    },
    [selectedAsset, syncDetailUrl],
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
  }, [queryClient, selectedAsset?.id]);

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
  }, []);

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
  }, [pushFolderToUrl]);

  const selectGroupFilterOnly = useCallback(
    (code: string) => {
      setGroupSelection(code);
      setSelectedYear(null);
      setSelectedMonth(null);
      setSelectedDay(null);
      pushFolderToUrl(code, null, null, null);
    },
    [pushFolderToUrl],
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
  }, [updateQuery]);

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
  }, []);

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

type AssetsPageMainViewModel = ReturnType<typeof useAssetsPageMainModel>;

function AssetsPageMainViewToolbar({
  model,
}: Readonly<{ model: AssetsPageMainViewModel }>) {
  const {
    facetsQuery,
    filterDraft,
    updateFilterDraft,
    assetCategories,
    facetActiveCount,
    onSearchFilters,
    onResetFilters,
    onDraftFacetApprovalChange,
    onDraftFacetFileTypeChange,
    onDraftFacetMimeTypeChange,
    onDraftFacetUploadedDateRangeChange,
    onClearFacetDraftOnly,
    toInclusiveYmdOrUndefined,
  } = model;

  const searchPanel = ASSETS_LIST_COPYWRITING.searchPanel;

  return (
    <SystemFilterPanel
      className="shrink-0"
      defaultOpen={false}
      onEnterSearch={onSearchFilters}
      titleExtra={
        facetActiveCount > 0 ? (
          <span className="ml-1.5 rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white">
            {facetActiveCount}
          </span>
        ) : null
      }
    >
      <div className="space-y-4">
        <section
          aria-labelledby="asset-search-q-heading"
          className="rounded-lg border border-dashed border-slate-200/90 bg-white p-3 shadow-sm"
        >
          <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <div className="min-w-0">
              <h3
                id="asset-search-q-heading"
                className="text-xs font-semibold text-slate-800"
              >
                {searchPanel.qHeading}
              </h3>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <FilterTextField
              label={searchPanel.qHeading}
              labelSpanClassName="sr-only"
              value={filterDraft.q}
              onChange={(v) => updateFilterDraft({ q: v })}
              placeholder={ASSETS_LIST_COPYWRITING.search.placeholder}
              autoComplete="off"
            />
            <FilterSelectField
              label="자산 분류"
              value={filterDraft.categoryId ?? ''}
              onChange={(v) =>
                updateFilterDraft({ categoryId: v.length > 0 ? v : undefined })
              }
              options={[
                { value: '', label: '전체 분류' },
                ...assetCategories.map((category) => ({
                  value: String(category.id),
                  label: category.active
                    ? category.name
                    : `${category.name} (미사용)`,
                })),
              ]}
            />
          </div>
        </section>

        <section
          aria-labelledby="asset-search-facet-heading"
          className="rounded-lg border border-dashed border-slate-200/90 bg-white p-3 shadow-sm"
        >
          <FacetFilterInner
            isLoading={facetsQuery.isLoading}
            data={facetsQuery.data}
            approvalStatus={filterDraft.approvalStatus}
            fileType={filterDraft.fileType}
            mimeType={filterDraft.mimeType}
            uploadedDateFrom={filterDraft.uploadedDateFrom}
            uploadedDateTo={filterDraft.uploadedDateTo}
            toInclusiveYmd={toInclusiveYmdOrUndefined}
            onApprovalChange={onDraftFacetApprovalChange}
            onFileTypeChange={onDraftFacetFileTypeChange}
            onMimeTypeChange={onDraftFacetMimeTypeChange}
            onUploadedDateRangeChange={onDraftFacetUploadedDateRangeChange}
            onClear={onClearFacetDraftOnly}
            showHeader
            showClearButton={false}
            headerTitleOverride={searchPanel.facetHeading}
            headerSubtitleVisible={searchPanel.facetHint}
          />
        </section>
      </div>

      <div className="mt-4 border-t border-slate-200/80 pt-3">
        <PageSizeSearchRow variant="system" onReset={onResetFilters} />
      </div>
    </SystemFilterPanel>
  );
}

function AssetsPageMainListMain({
  model,
}: Readonly<{ model: AssetsPageMainViewModel }>) {
  const {
    activeFilterChips,
    selectedCount,
    setTagsModalOpen,
    selectedIds,
    setSelectedIds,
    onDeleteSelected,
    assetGridSection,
    items,
    marqueeSelection,
  } = model;

  const { containerRef, overlayStyle } = marqueeSelection;

  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-x-hidden rounded-xl border border-slate-200/80 bg-white p-4">
      <div className="shrink-0 space-y-4">
        {activeFilterChips.length > 0 ? (
          <div className="rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs text-slate-600">
            <ul
              className="m-0 flex list-none flex-wrap gap-2 p-0"
              aria-label="적용 중인 필터"
            >
              {activeFilterChips.map((c) => (
                <li key={c.id} className="list-none">
                  <button
                    type="button"
                    className="inline-flex max-w-full items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 shadow-sm hover:bg-slate-50"
                    onClick={c.onRemove}
                  >
                    <span className="truncate" title={c.label}>{c.label}</span>
                    <span className="sr-only">필터 제거</span>
                    <span className="text-slate-400" aria-hidden="true">
                      ×
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {selectedCount > 0 ? (
          <AssetSelectionActionBar
            selectedIds={selectedIds}
            assetsInPage={items}
            onDelete={() => void onDeleteSelected()}
            onOpenBulkTags={() => setTagsModalOpen(true)}
            onClearSelection={() => setSelectedIds(new Set())}
          />
        ) : (
          <div className="rounded-lg border border-dashed border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
            {ASSETS_LIST_COPYWRITING.selectionRail.hint}
          </div>
        )}
      </div>

      <div ref={containerRef} className="relative min-h-0 flex-1">
        {overlayStyle ? (
          <div
            className="pointer-events-none absolute z-[25] border border-blue-500/60 bg-blue-400/15"
            style={{
              left: overlayStyle.left,
              top: overlayStyle.top,
              width: overlayStyle.width,
              height: overlayStyle.height,
            }}
            aria-hidden
          />
        ) : null}
        <div className="flex-1">{assetGridSection}</div>
      </div>
    </main>
  );
}

function AssetsPageMainViewModals({
  model,
}: Readonly<{ model: AssetsPageMainViewModel }>) {
  const {
    queryClient,
    canEdit,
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
    setTagsModalOpen,
    tagsEditMode,
    setTagsEditMode,
    bulkAddTagsMutation,
    bulkRemoveTagsMutation,
    tagsText,
    setTagsText,
    updateMutation,
    onSaveTags,
    selectedCount,
    canCreate,
    setUploadPanelOpen,
  } = model;

  return (
    <>
      <AssetDetailsPanel
        open={detailOpen}
        asset={selectedAsset}
        canEdit={canEdit}
        canDelete={canDelete}
        detailTab={detailTab}
        onDetailTabChange={onDetailTabChange}
        onClose={closeDetail}
        onRequestDelete={() => setDeleteOpen(true)}
        onRenditionReprocessSuccess={onRenditionReprocessSuccess}
        onWorkflowSuccess={onRenditionReprocessSuccess}
      />

      <AssetDeleteConfirmModal
        open={deleteOpen}
        asset={selectedAsset}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => {
          queryClient.invalidateQueries({ queryKey: assetsKeys.root() });
          queryClient.invalidateQueries({ queryKey: assetsKeys.folders() });
        }}
      />

      {canCreate ? (
        <AssetUploadWizard
          variant="modal"
          open={uploadPanelOpen}
          onClose={() => setUploadPanelOpen(false)}
          canCreate={canCreate}
          groupSelection={groupSelection}
          showGroupNodes={showGroupNodes}
          onUploadedToDate={({ groupCode, uploadedDate }) => {
            const [yy, mm, dd] = uploadedDate.split('-');
            const sp = new URLSearchParams();
            if (showGroupNodes && groupCode) {
              sp.set('groupCode', groupCode);
            }
            if (yy) sp.set('year', yy);
            if (mm) sp.set('month', mm);
            if (dd) sp.set('day', dd);
            const qs = sp.toString();
            queryClient.invalidateQueries({ queryKey: assetsKeys.root() });
            queryClient.invalidateQueries({ queryKey: assetsKeys.folders() });
            queryClient.invalidateQueries({
              queryKey: assetsKeys.facetsRoot(),
            });
            router.push(
              qs.length > 0 ? `/admin/assets/list?${qs}` : '/admin/assets/list',
            );
          }}
        />
      ) : null}

      <ModalShell
        open={tagsModalOpen}
        ariaLabelledBy="asset-tags-title"
        onClose={() => setTagsModalOpen(false)}
        innerClassName="w-[min(100vw-2rem,30rem)]"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
          <h2
            id="asset-tags-title"
            className="text-base font-semibold text-slate-900"
          >
            태그 편집
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            {selectedCount === 1
              ? '쉼표로 구분해 입력하세요.'
              : `선택: ${selectedCount}개`}
          </p>
          {selectedCount > 1 ? (
            <div className="mt-3 flex items-center gap-2 text-sm">
              <span className="text-slate-600">작업</span>
              <Select
                className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                aria-label="작업"
                value={tagsEditMode}
                onChange={(e) =>
                  setTagsEditMode(e.target.value as typeof tagsEditMode)
                }
                disabled={
                  bulkAddTagsMutation.isPending ||
                  bulkRemoveTagsMutation.isPending
                }
              >
                <option value="add">추가</option>
                <option value="remove">삭제</option>
              </Select>
            </div>
          ) : null}
          <Input
            className="mt-3 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="banner, main"
            disabled={
              updateMutation.isPending ||
              bulkAddTagsMutation.isPending ||
              bulkRemoveTagsMutation.isPending
            }
          />
          <div className="mt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-lg"
              onClick={() => setTagsModalOpen(false)}
              disabled={
                updateMutation.isPending ||
                bulkAddTagsMutation.isPending ||
                bulkRemoveTagsMutation.isPending
              }
            >
              <IconX className="mr-1 h-4 w-4" aria-hidden />
              취소
            </Button>
            <Button
              type="button"
              size="sm"
              className="rounded-lg"
              onClick={() => void onSaveTags()}
              disabled={
                updateMutation.isPending ||
                bulkAddTagsMutation.isPending ||
                bulkRemoveTagsMutation.isPending
              }
            >
              <IconSave className="mr-1 h-4 w-4" aria-hidden />
              {updateMutation.isPending ||
              bulkAddTagsMutation.isPending ||
              bulkRemoveTagsMutation.isPending
                ? '저장 중…'
                : '저장'}
            </Button>
          </div>
        </div>
      </ModalShell>
    </>
  );
}

function AssetsPageMainView({
  model,
}: Readonly<{ model: AssetsPageMainViewModel }>) {
  const loading = model.assetsQuery.isLoading;
  const err = model.assetsQuery.error;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <AssetsPageMainViewToolbar model={model} />
      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:grid lg:grid-cols-[18rem_1fr] lg:items-stretch lg:gap-4">
        <div className="min-h-0 min-w-0">{model.leftRailContent}</div>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto">
          {loading ? (
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow">
              <TableSkeleton rows={8} columns={5} />
            </div>
          ) : null}
          {!loading && err ? (
            <div className="rounded-2xl border border-slate-200/90 bg-white shadow">
              <ErrorState
                title="자산 목록을 불러오지 못했습니다."
                onRetry={() => void model.assetsQuery.refetch()}
              />
            </div>
          ) : null}
          {loading || err ? null : (
            <>
              <SystemGridToolbar
                className="mb-0 shrink-0"
                pageSize={model.pageSize}
                onPageSizeChange={model.onPageSizeChange}
                page={model.page}
                totalPages={model.totalPages}
                total={model.total}
                showPageSizeLabel={false}
                showResultSummary={false}
                middleSlot={
                  <AssetListDisplayOptions
                    viewMode={model.viewMode}
                    onViewModeChange={model.setViewMode}
                    disabled={model.assetsQuery.isLoading}
                  />
                }
                rightSlot={
                  <>
                    <PaginationNumberBar
                      variant="toolbar"
                      page={model.page}
                      totalPages={model.totalPages}
                      total={model.total}
                      onPageChange={model.setPage}
                    />
                    {model.canCreate ? (
                      <Button
                        type="button"
                        size="sm"
                        className="h-9 shrink-0 rounded-lg"
                        disabled={model.assetsQuery.isLoading}
                        onClick={() => model.setUploadPanelOpen(true)}
                      >
                        <IconPlus className="mr-1 h-4 w-4" />
                        {ASSETS_LIST_COPYWRITING.toolbar.newAsset}
                      </Button>
                    ) : null}
                  </>
                }
              />
              <AssetsPageMainListMain model={model} />
            </>
          )}
        </div>
      </div>
      <AssetsPageMainViewModals model={model} />
    </div>
  );
}

function AssetsPageMain() {
  const setHeadingOverride = useSetAdminHeadingOverride();
  useEffect(() => {
    setHeadingOverride({
      label: '자산 조회',
      description:
        '자산을 등록하고 조회, 수정합니다. 삭제된 자산은 삭제 관리에서 복구·영구 삭제하세요.',
    });
    return () => setHeadingOverride(null);
  }, [setHeadingOverride]);
  const model = useAssetsPageMainModel();
  return <AssetsPageMainView model={model} />;
}
