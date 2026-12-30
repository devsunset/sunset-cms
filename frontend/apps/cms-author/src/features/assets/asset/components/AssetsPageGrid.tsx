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
import { type MouseEvent, type ReactNode } from 'react';

import { type AssetListSortBy, type AssetListSortDir, type AssetListViewMode } from '@/features/assets/asset/components/AssetListDisplayOptions';
import { AssetSingleSelectionOverlay } from '@/features/assets/asset/components/AssetSingleSelectionOverlay';
import { formatBytes } from '@/features/assets/asset/lib/constants/asset-upload-policy';
import { ASSETS_LIST_COPYWRITING } from '@/features/assets/asset/lib/constants/assets-list-copywriting';
import { type AssetResponse } from '@/features/assets/asset/types/asset';
import { IconPlus, IconRotateCcw } from '@/shared/components/UiIcons';
import { codeLabel } from '@/shared/lib/status-labels';

import { AssetCard } from './AssetCard';
import { ApprovalStatusBadge } from './AssetsPageBadges';

import { Button } from '@sunset/ui';

export function AssetListLoadingSkeleton() {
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

export function AssetGridLoadingSkeleton() {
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

/**
 * 리스트 헤더 그리드 — `AssetListRow` 본문과 동일한 트랙.
 * - 제목: 가변(1fr). 나머지는 짧은 값 위주로 폭 최소화.
 * - MIME / 용량 / 업로드일 / 승인 / 처리: 대략적 최대 길이에 맞춘 고정 트랙(말줄임은 셀에서 처리).
 */
export const ASSET_LIST_ROW_GRID_CLASS =
  'grid grid-cols-[minmax(0,1fr)_minmax(0,6.5rem)_5.25rem_7rem_7.5rem_7rem] items-center gap-x-1.5 gap-y-0';

/** 리스트 헤더 행 — 데이터 행(`AssetListRow`의 `pl-3`·`py-2`)과 동일한 안쪽 여백으로 열 정렬 */

/** 리스트 헤더 행 — 데이터 행(`AssetListRow`의 `pl-3`·`py-2`)과 동일한 안쪽 여백으로 열 정렬 */
export const ASSET_LIST_HEADER_ROW_CLASS = 'pl-3 pr-3 py-2';

export function AssetListSortableColumnHeader({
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

export function renderAssetGridSection(params: {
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

export function AssetListRow({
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
          selected ? 'ring-2 ring-foreground/30' : ''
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

export function AssetGridEmptyStateHintView(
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
