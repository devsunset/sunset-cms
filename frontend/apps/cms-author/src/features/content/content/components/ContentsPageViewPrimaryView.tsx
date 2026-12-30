'use client';

import Link from 'next/link';

import { CONTENT_PAGE_SIZE_OPTIONS } from '@/features/content/content/lib/model/ContentsPageShared';
import {
  DatetimeLocalField,
  FILTER_CONTROL_CLASS,
  SelectField,
  TextField as FilterTextField,
} from '@/shared/components/FilterControls';
import {
  PaginationNumberBar,
  SystemGridToolbar,
} from '@/shared/components/ListPaging';
import { SystemDataTable } from '@/shared/components/SystemDataTable';
import {
  IconChevronDown,
  IconChevronUp,
  IconCopy,
  IconRotateCcw,
  IconSave,
  IconSearch,
  IconTrash,
  IconX,
} from '@/shared/components/UiIcons';

import { SelectedNodeSummary } from './ContentsPageControls';
import { SiteMapTreePanel } from './SiteMapTreePanel';
import { useContentsPageViewModel } from './useContentsPageViewModel';

import { Button, cn, Input } from '@sunset/ui';

type ContentsPageViewPrimaryViewProps = Readonly<{
  model: ReturnType<typeof useContentsPageViewModel>;
}>;

export function ContentsPageViewPrimaryView({
  model,
}: ContentsPageViewPrimaryViewProps) {
  const {
    selectedContentIds,
    collapsed,
    setCollapsed,
    page,
    pageSize,
    selectedSiteNodeId,
    effectiveSiteNodeId,
    onSelectSiteNode,
    setPage,
    expandedNodeIds,
    setExpandedNodeIds,
    nodeDeleteCheckLoading,
    siteNodes,
    isLoading,
    listError,
    refetchContents,
    contents,
    total,
    totalPages,
    selectedNode,
    selectedNodePath,
    getContentRowId,
    visibleTree,
    deleteSiteNode,
    contentSorting,
    setContentSorting,
    openCreateModal,
    openEditModal,
    openDeleteNodeModal,
    onPageSizeChange,
    includeDescendantsText,
    canManageLeafModule,
    canCreateSiteNodes,
    canUpdateSiteNodes,
    canDeleteSiteNodes,
    canCreateContentFlow,
    filtersExpanded,
    setFiltersExpanded,
    draftFilters,
    setDraftFilters,
    applySearch,
    resetSearch,
    canRequestDeploy,
    canDeleteContent,
    deleteTargetIds,
    deleteDisabledReason,
    deletingContents,
    onDeleteSelectedContents,
    selectedContents,
    hasSingleSelectedContent,
    publishedSelectedIds,
    deployTargetIds,
    cancelTargetEligibleIds,
    deployDisabledReason,
    cancelDisabledReason,
    openDeployWizardAfterApprovalCheck,
    openCancelWizardAfterApprovalCheck,
    tableColumns,
    serviceStatusOptions,
    statusOptions,
    workflowStatusOptions,
  } = model;
  return (
    <>
      <SiteMapTreePanel
        visibleTree={visibleTree}
        siteNodes={siteNodes}
        selectedSiteNodeId={effectiveSiteNodeId}
        onSelectSiteNode={onSelectSiteNode}
        expandedNodeIds={expandedNodeIds}
        setExpandedNodeIds={setExpandedNodeIds}
        openCreateModal={openCreateModal}
        openEditModal={openEditModal}
        openDeleteNodeModal={openDeleteNodeModal}
        deleteSiteNode={deleteSiteNode}
        nodeDeleteCheckLoading={nodeDeleteCheckLoading}
        canManageLeafModule={canManageLeafModule}
        canCreateSiteNodes={canCreateSiteNodes}
        canUpdateSiteNodes={canUpdateSiteNodes}
        canDeleteSiteNodes={canDeleteSiteNodes}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((v) => !v)}
      />

      <div className="space-y-3">
        <div className="rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-foreground">
          <div className="flex min-w-0 flex-nowrap items-center gap-3">
            <h3 className="shrink-0 text-sm leading-none font-semibold text-foreground">
              콘텐츠 제작
            </h3>
            <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
              <SelectedNodeSummary
                selectedNode={selectedNode}
                selectedNodePath={selectedNodePath}
              />
              <span className="shrink-0 text-xs text-muted-foreground">
                {includeDescendantsText}
              </span>
            </div>
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <SystemGridToolbar
              className="mb-0 shrink-0"
              pageSize={pageSize}
              pageSizeOptions={CONTENT_PAGE_SIZE_OPTIONS}
              onPageSizeChange={onPageSizeChange}
              page={page}
              totalPages={totalPages}
              total={total}
              rowCount={contents.length}
            />
            <form
              className="order-3 w-full min-w-0 sm:order-none sm:flex-1"
              onSubmit={(e) => {
                e.preventDefault();
                applySearch();
              }}
              role="search"
            >
              <div className="flex w-full flex-wrap items-center justify-start gap-2 sm:justify-center">
                <Input
                  className={cn(
                    FILTER_CONTROL_CLASS,
                    'w-full max-w-[18rem] min-w-[10rem] shrink-0',
                  )}
                  placeholder="제목, URL, 작성자 검색…"
                  value={draftFilters.q}
                  onChange={(ev) =>
                    setDraftFilters({ ...draftFilters, q: ev.target.value })
                  }
                  aria-label="콘텐츠 검색어"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 shrink-0 whitespace-nowrap"
                  onClick={() => setFiltersExpanded((v) => !v)}
                >
                  {filtersExpanded ? (
                    <IconChevronUp className="mr-1" />
                  ) : (
                    <IconChevronDown className="mr-1" />
                  )}
                  상세 필터
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 shrink-0"
                  onClick={resetSearch}
                >
                  <IconRotateCcw className="mr-1" />
                  초기화
                </Button>
                <Button type="submit" size="sm" className="h-9 shrink-0">
                  <IconSearch className="mr-1" />
                  검색
                </Button>
              </div>
            </form>
            <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-3">
              {canRequestDeploy ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      selectedContentIds.length === 0 ||
                      deployTargetIds.length === 0
                    }
                    onClick={openDeployWizardAfterApprovalCheck}
                    title={deployDisabledReason}
                  >
                    <IconSave className="mr-1" />
                    발행신청
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      selectedContentIds.length === 0 ||
                      publishedSelectedIds.length === 0 ||
                      cancelTargetEligibleIds.length === 0
                    }
                    onClick={openCancelWizardAfterApprovalCheck}
                    title={cancelDisabledReason}
                  >
                    <IconX className="mr-1" />
                    발행취소
                  </Button>
                </>
              ) : null}
              {canDeleteContent ? (
                <Button asChild type="button" variant="outline" size="sm">
                  <Link href="/admin/content/contents/trash">
                    <IconTrash className="mr-1" />
                    휴지통
                  </Link>
                </Button>
              ) : null}
              {canDeleteContent ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={
                    selectedContentIds.length === 0 ||
                    deleteTargetIds.length === 0 ||
                    deletingContents
                  }
                  onClick={onDeleteSelectedContents}
                  title={deleteDisabledReason}
                >
                  <IconTrash className="mr-1" />
                  {deletingContents ? '이동 중…' : '휴지통으로 이동'}
                </Button>
              ) : null}
              {canCreateContentFlow ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!hasSingleSelectedContent}
                  title={
                    hasSingleSelectedContent
                      ? undefined
                      : '콘텐츠를 1개만 선택해 주세요.'
                  }
                  onClick={() => {
                    const one = selectedContents[0];
                    if (one == null) {
                      return;
                    }
                    const sourceId = one.id;
                    const parentId =
                      one.siteNodeId ?? effectiveSiteNodeId ?? null;
                    const presetName = `${one.title} (복사)`;
                    openCreateModal(parentId, {
                      cmsFixed: true,
                      presetName,
                      copyFromContentId: sourceId,
                    });
                  }}
                >
                  <IconCopy className="mr-1" />
                  콘텐츠 복사
                </Button>
              ) : null}
            </div>
          </div>

          {filtersExpanded ? (
            <form
              className="rounded-xl border border-slate-200/90 bg-white p-3 shadow-sm"
              onSubmit={(e) => {
                e.preventDefault();
                applySearch();
              }}
              role="search"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                {/* 그리드 컬럼 순서에 맞춤(작성자부터 포함) */}
                <FilterTextField
                  label="ID"
                  value={draftFilters.id}
                  onChange={(v) => setDraftFilters({ ...draftFilters, id: v })}
                  placeholder="예: 123"
                />
                <FilterTextField
                  label="제목"
                  value={draftFilters.title}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, title: v })
                  }
                  placeholder="제목 일부"
                />
                <FilterTextField
                  label="URL (slug)"
                  value={draftFilters.slug}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, slug: v })
                  }
                  placeholder="test"
                />
                <SelectField
                  label="상태"
                  value={draftFilters.status}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, status: v })
                  }
                  options={statusOptions}
                />
                <SelectField
                  label="발행 상태"
                  value={draftFilters.serviceStatus}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, serviceStatus: v })
                  }
                  options={serviceStatusOptions}
                />
                <DatetimeLocalField
                  label="발행 상태 시각(From)"
                  value={draftFilters.serviceStatusAtFrom}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, serviceStatusAtFrom: v })
                  }
                  timePreset="start"
                />
                <DatetimeLocalField
                  label="발행 상태 시각(To)"
                  value={draftFilters.serviceStatusAtTo}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, serviceStatusAtTo: v })
                  }
                  timePreset="end"
                />
                <FilterTextField
                  label="발행 상태 작성자"
                  value={draftFilters.serviceStatusActor}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, serviceStatusActor: v })
                  }
                  placeholder="userid 또는 이름"
                />

                <SelectField
                  label="워크플로 상태"
                  value={draftFilters.workflowStatus}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, workflowStatus: v })
                  }
                  options={workflowStatusOptions}
                />
                <DatetimeLocalField
                  label="워크플로우 상태 시각(From)"
                  value={draftFilters.workflowStatusAtFrom}
                  onChange={(v) =>
                    setDraftFilters({
                      ...draftFilters,
                      workflowStatusAtFrom: v,
                    })
                  }
                  timePreset="start"
                />
                <DatetimeLocalField
                  label="워크플로우 상태 시각(To)"
                  value={draftFilters.workflowStatusAtTo}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, workflowStatusAtTo: v })
                  }
                  timePreset="end"
                />
                <FilterTextField
                  label="워크플로우 상태 작성자"
                  value={draftFilters.workflowStatusActor}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, workflowStatusActor: v })
                  }
                  placeholder="userid 또는 이름"
                />

                {/* 그리드 컬럼 외 보조 검색(필요 시) */}
              </div>
            </form>
          ) : null}

          <SystemDataTable
            data={contents}
            columns={tableColumns as any}
            getRowId={getContentRowId}
            loading={isLoading}
            error={listError ? '콘텐츠 목록을 불러오지 못했습니다.' : null}
            onRetry={() => void refetchContents()}
            emptyDescription="검색 조건을 바꾸거나 새 콘텐츠를 만들어 보세요."
            emptyAction={
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetSearch}
                >
                  검색 초기화
                </Button>
                {canDeleteContent ? (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={
                      selectedContentIds.length === 0 ||
                      deleteTargetIds.length === 0 ||
                      deletingContents
                    }
                    onClick={onDeleteSelectedContents}
                    title={deleteDisabledReason}
                  >
                    <IconTrash className="mr-1" />
                    {deletingContents ? '이동 중…' : '휴지통으로 이동'}
                  </Button>
                ) : null}
                {canCreateContentFlow ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => openCreateModal(selectedSiteNodeId)}
                  >
                    새 콘텐츠
                  </Button>
                ) : null}
              </>
            }
            sorting={contentSorting}
            onSortingChange={(next) => {
              setPage(0);
              setContentSorting(next);
            }}
            manualSorting
            emptyLabel="콘텐츠가 없습니다."
          />
        </div>
        <PaginationNumberBar
          page={page}
          totalPages={totalPages}
          total={total}
          onPageChange={setPage}
        />
      </div>
    </>
  );
}
