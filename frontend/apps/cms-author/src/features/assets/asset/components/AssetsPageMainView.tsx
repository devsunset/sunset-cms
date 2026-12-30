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
import { useEffect } from 'react';

import { useSetAdminHeadingOverride } from '@/features/admin-layout/lib/context/AdminHeadingOverrideContext';
import { AssetUploadWizard } from '@/features/assets/asset/components/asset-upload/AssetUploadWizard';
import { AssetDetailsPanel } from '@/features/assets/asset/components/AssetDetailsPanel';
import { FacetFilterInner } from '@/features/assets/asset/components/AssetFacetFilterPanel';
import { AssetListDisplayOptions } from '@/features/assets/asset/components/AssetListDisplayOptions';
import { AssetSelectionActionBar } from '@/features/assets/asset/components/AssetSelectionActionBar';
import { ASSETS_LIST_COPYWRITING } from '@/features/assets/asset/lib/constants/assets-list-copywriting';
import { assetsKeys } from '@/features/assets/asset/lib/query-keys';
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
import { IconPlus, IconSave, IconX } from '@/shared/components/UiIcons';

import { AssetDeleteConfirmModal } from './AssetDeleteConfirmModal';
import {
  AssetsPageMainViewModel,
  useAssetsPageMainModel,
} from './useAssetsPageMainModel';

import { Button, ErrorState, Input, Select, TableSkeleton } from '@sunset/ui';

export function AssetsPageMainViewToolbar({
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
          <span className="ml-1.5 rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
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

export function AssetsPageMainListMain({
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
    <section
      aria-label="자산 목록"
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-x-hidden rounded-xl border border-slate-200/80 bg-white p-4"
    >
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
                    <span className="truncate" title={c.label}>
                      {c.label}
                    </span>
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
            className="pointer-events-none absolute z-[25] border border-foreground/40 bg-primary"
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
    </section>
  );
}

export function AssetsPageMainViewModals({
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
                className="focus:ring-ring h-10 rounded-lg border border-slate-200 bg-white px-2 text-sm outline-none focus:ring-2"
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
            className="focus:ring-ring mt-3 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:ring-2"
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

export function AssetsPageMainView({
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
            <div className="overflow-hidden rounded-lg border border-slate-200/90 bg-white shadow">
              <TableSkeleton rows={8} columns={5} />
            </div>
          ) : null}
          {!loading && err ? (
            <div className="rounded-lg border border-slate-200/90 bg-white shadow">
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

export function AssetsPageMain() {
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
