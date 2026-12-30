'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import type { DeployQueueQuickScope } from '@/features/content/deploy/hooks/useDeployQueue';
import {
  useDeployQueueList,
  useDeployQueueSummary,
} from '@/features/content/deploy/hooks/useDeployQueue';
import {
  createDefaultDeployQueueFilters,
  createEmptyDeployQueueFilters,
} from '@/features/content/deploy/lib/deploy-queue-default-filters';
import { DEFAULT_DEPLOY_QUEUE_SORT } from '@/features/content/deploy/lib/deploy-queue-sort';
import { buildDeployQueueColumns } from '@/features/content/deploy/lib/DeployQueueColumns';
import {
  DEPLOY_QUEUE_PRIORITY_OPTIONS,
  DEPLOY_QUEUE_REQUEST_TYPE_OPTIONS,
  DEPLOY_QUEUE_STAGE_NO_OPTIONS,
  DEPLOY_QUEUE_STATUS_OPTIONS,
  type DeployQueueFilterState,
  type DeployQueueResponse,
} from '@/features/content/deploy/types';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import {
  DatetimeLocalField,
  SelectField,
  TextField as Field,
} from '@/shared/components/FilterControls';
import {
  PaginationNumberBar,
  SystemGridToolbar,
} from '@/shared/components/ListPaging';
import { SystemDataTable } from '@/shared/components/SystemDataTable';
import { SystemFilterPanel } from '@/shared/components/SystemFilterPanel';
import {
  IconCheck,
  IconPencil,
  IconRotateCcw,
  IconSearch,
} from '@/shared/components/UiIcons';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';
import {
  clampPageSize,
  DEFAULT_PAGE_SIZE,
  type PageSizeOption,
} from '@/shared/lib/pagination';

import { DeployApprovalReviewModal } from './DeployApprovalReviewModal';
import { DeployQueueSummaryCards } from './DeployQueueSummaryCards';

import { Button, cn } from '@sunset/ui';
import type { SortingState } from '@tanstack/react-table';

/** `/admin/content/deploy` — 발행·발행 취소 결재 큐 조회 */
export function ContentDeployApprovalPage() {
  const { session, loading: sessionLoading } = useRbacSession();
  const canRead = canPermission(session, 'CONTENT_DEPLOY', 'READ');
  // 날짜 기본값(7일 전)은 마운트 후 로컬 타임존으로 채운다. 그 전에는
  // 빈 조건으로 조회가 나가지 않게 막는다(SSR/클라이언트 날짜 차이로 인한
  // hydration mismatch 방지).
  const [defaultsReady, setDefaultsReady] = useState(false);
  const queryEnabled = !sessionLoading && canRead && defaultsReady;
  const searchParams = useSearchParams();
  const router = useRouter();

  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<PageSizeOption>(DEFAULT_PAGE_SIZE);
  const [draft, setDraft] = useState<DeployQueueFilterState>(() =>
    createEmptyDeployQueueFilters(),
  );
  const [applied, setApplied] = useState<DeployQueueFilterState>(() =>
    createEmptyDeployQueueFilters(),
  );

  useEffect(() => {
    const defaults = createDefaultDeployQueueFilters();
    setDraft(defaults);
    setApplied(defaults);
    setDefaultsReady(true);
  }, []);
  const [searchSeq, setSearchSeq] = useState(0);
  const [sorting, setSorting] = useState<SortingState>(
    DEFAULT_DEPLOY_QUEUE_SORT,
  );
  const [quickScope, setQuickScope] = useState<DeployQueueQuickScope>('ALL');
  const [deployModalOpen, setDeployModalOpen] = useState(false);
  const [deployModalRequestId, setDeployModalRequestId] = useState<
    number | null
  >(null);

  const {
    data: summaryRes,
    isLoading: summaryLoading,
    error: summaryError,
  } = useDeployQueueSummary(applied, searchSeq, queryEnabled, quickScope);
  const {
    data: listRes,
    isLoading: listLoading,
    error: listError,
    refetch: refetchList,
  } = useDeployQueueList(
    page,
    pageSize,
    applied,
    sorting,
    searchSeq,
    queryEnabled,
    quickScope,
  );

  useToastQueryError(summaryError, {
    title: '발행 결재 요약을 불러오지 못했습니다',
    enabled: queryEnabled,
  });
  useToastQueryError(listError, {
    title: '발행 결재 목록을 불러오지 못했습니다',
    enabled: queryEnabled,
  });

  const summary =
    summaryRes?.success && summaryRes.data != null ? summaryRes.data : null;
  const listData = listRes?.success ? listRes.data : null;
  const rows = useMemo(
    (): readonly DeployQueueResponse[] => listData?.items ?? [],
    [listData],
  );
  const total = listData?.total ?? 0;
  const totalPages = pageSize > 0 ? Math.ceil(total / pageSize) || 1 : 1;

  const getRowId = useCallback((row: DeployQueueResponse) => String(row.id), []);
  const columns = useMemo(
    () =>
      buildDeployQueueColumns({
        onContentTitleClick: (row) => {
          setDeployModalRequestId(row.id);
          setDeployModalOpen(true);
        },
      }),
    [],
  );

  const closeDeployModal = useCallback(() => {
    setDeployModalOpen(false);
    setDeployModalRequestId(null);
    router.replace('/admin/content/deploy', { scroll: false });
  }, [router]);

  useEffect(() => {
    if (searchParams == null) {
      return;
    }
    const raw = searchParams.get('openDeployRequest');
    if (raw == null || raw.trim() === '') {
      return;
    }
    const id = Number(raw);
    if (!Number.isFinite(id) || id <= 0) {
      return;
    }
    setDeployModalRequestId(id);
    setDeployModalOpen(true);
  }, [searchParams]);

  useEffect(() => {
    if (total === 0) return;
    if (page >= totalPages) {
      setPage(Math.max(0, totalPages - 1));
    }
  }, [total, totalPages, page]);

  const onSearch = () => {
    setPage(0);
    setApplied(draft);
    setSearchSeq((n) => n + 1);
  };

  /** 서머리 카드 클릭: 상단 상태만 바꾸고 검색 버튼과 동일하게 조회 */
  const onSummaryStatusPick = useCallback((statusCode: string) => {
    setPage(0);
    setDraft((prev) => ({ ...prev, status: statusCode }));
    setApplied((prev) => ({ ...prev, status: statusCode }));
    setSearchSeq((n) => n + 1);
  }, []);

  const setField = (key: keyof DeployQueueFilterState, v: string) => {
    setDraft((prev) => ({ ...prev, [key]: v }));
  };

  const applyQuickScope = (scope: DeployQueueQuickScope) => {
    setQuickScope(scope);
    setPage(0);

    // 검색 조건은 유지하되, 버튼에 해당하는 조건만 클리어하고 조회한다.
    setDraft((prev) => {
      if (scope === 'MY_REQUESTS') {
        return prev.requesterQuery ? { ...prev, requesterQuery: '' } : prev;
      }
      if (scope === 'MY_APPROVALS') {
        return prev.approverNameQuery
          ? { ...prev, approverNameQuery: '' }
          : prev;
      }
      return prev;
    });
    setApplied((prev) => {
      if (scope === 'MY_REQUESTS') {
        return prev.requesterQuery ? { ...prev, requesterQuery: '' } : prev;
      }
      if (scope === 'MY_APPROVALS') {
        return prev.approverNameQuery
          ? { ...prev, approverNameQuery: '' }
          : prev;
      }
      return prev;
    });
    setSearchSeq((n) => n + 1);
  };

  const onReset = () => {
    const defaults = createDefaultDeployQueueFilters();
    setDraft(defaults);
    setPage(0);
    setApplied(defaults);
    setSorting(DEFAULT_DEPLOY_QUEUE_SORT);
    setQuickScope('ALL');
    setSearchSeq((n) => n + 1);
  };

  const onSortingChange = useCallback((next: SortingState) => {
    setSorting(next.length === 0 ? DEFAULT_DEPLOY_QUEUE_SORT : next);
    setPage(0);
  }, []);

  const onPageSizeChange = (next: number) => {
    setPage(0);
    setPageSize(clampPageSize(next));
  };

  if (sessionLoading) {
    return (
      <div className="flex min-h-[8rem] items-center justify-center text-sm text-slate-500">
        세션을 확인하는 중...
      </div>
    );
  }

  if (!canRead) {
    return (
      <div className="rounded-lg border border-border bg-muted p-4 text-sm text-foreground">
        이 화면을 보려면 메뉴에 해당하는 CONTENT_DEPLOY 조회 권한이 필요합니다.
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <SystemFilterPanel className="shrink-0" onEnterSearch={onSearch}>
        <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-3 lg:grid-cols-6">
          <SelectField
            label="요청 유형"
            value={draft.requestType}
            onChange={(v) => setField('requestType', v)}
            options={[...DEPLOY_QUEUE_REQUEST_TYPE_OPTIONS]}
          />
          <SelectField
            label="우선순위"
            value={draft.priority}
            onChange={(v) => setField('priority', v)}
            options={[...DEPLOY_QUEUE_PRIORITY_OPTIONS]}
          />
          <SelectField
            label="상태"
            value={draft.status}
            onChange={(v) => setField('status', v)}
            options={[...DEPLOY_QUEUE_STATUS_OPTIONS]}
          />
          <Field
            label="콘텐츠 제목"
            value={draft.contentTitleQuery}
            onChange={(v) => setField('contentTitleQuery', v)}
            placeholder="부분 일치"
          />
          <Field
            label="요청자명"
            value={draft.requesterQuery}
            onChange={(v) => setField('requesterQuery', v)}
            placeholder="부분 일치"
          />
          <Field
            label="승인자명"
            value={draft.approverNameQuery}
            onChange={(v) => setField('approverNameQuery', v)}
            placeholder="부분 일치"
          />
          <SelectField
            label="결재단계"
            value={draft.stageNo}
            onChange={(v) => setField('stageNo', v)}
            options={[...DEPLOY_QUEUE_STAGE_NO_OPTIONS]}
          />
          <DatetimeLocalField
            label="요청일시 · 시작"
            value={draft.requestedFrom}
            onChange={(v) => setField('requestedFrom', v)}
            timePreset="start"
          />
          <DatetimeLocalField
            label="요청일시 · 끝"
            value={draft.requestedTo}
            onChange={(v) => setField('requestedTo', v)}
            timePreset="end"
          />
          {/* 화면 폭이 애매한 구간(lg 등)에서 버튼 묶음이 col4~6 폭을 초과하면 "겹침"이 발생할 수 있다.
              그래서 xl 이상에서만 옆 칸(col4~6)에 두고, 그 전 구간에서는 통째로 다음 줄(전체 폭)로 내린다. */}
          <label className="flex w-full min-w-0 flex-col gap-1 text-xs md:col-span-3 lg:col-span-6 lg:col-start-1 xl:col-span-3 xl:col-start-4 xl:justify-self-end">
            {/* DatetimeLocalField(검색 필터)와 동일한 라벨 높이/구조로 끝선을 정렬한다. */}
            <span
              className="flex items-start gap-1.5 opacity-0"
              aria-hidden="true"
            >
              <span className="min-w-0 flex-1 font-medium text-slate-600">
                액션
              </span>
            </span>
            {/* quick 버튼은 초기화 왼쪽, 검색은 마지막(우측).
                버튼이 개별로 찢어져 래핑되지 않도록, sm 이상에서는 nowrap으로 한 덩어리 유지.
                공간이 부족하면 label이 그리드에서 통째로 다음 줄로 이동한다. */}
            <div className="flex flex-col items-end gap-2">
              <div className="flex flex-row flex-nowrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className={cn(
                    'rounded-lg border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
                    quickScope === 'MY_REQUESTS' &&
                      'border-primary bg-accent text-foreground',
                  )}
                  onClick={() => applyQuickScope('MY_REQUESTS')}
                  title="요청자 조건은 초기화되고(요청자=본인), 나머지 검색 조건은 유지됩니다."
                >
                  <IconPencil className="mr-1" />
                  본인요청건
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className={cn(
                    'rounded-lg border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
                    quickScope === 'MY_APPROVALS' &&
                      'border-primary bg-accent text-foreground',
                  )}
                  onClick={() => applyQuickScope('MY_APPROVALS')}
                  title="승인자명 조건은 초기화되고(현재 결재 승인자=본인), 나머지 검색 조건은 유지됩니다."
                >
                  <IconCheck className="mr-1" />
                  본인결재건
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-lg border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  onClick={onReset}
                >
                  <IconRotateCcw className="mr-1" />
                  초기화
                </Button>
                <Button
                  type="submit"
                  className="rounded-lg !border-0 !bg-primary !text-primary-foreground shadow-sm hover:brightness-110 focus-visible:ring-ring/50"
                >
                  <IconSearch className="mr-1 !text-white" />
                  검색
                </Button>
              </div>
            </div>
          </label>
        </div>
      </SystemFilterPanel>

      <div className="flex flex-col gap-3">
        <DeployQueueSummaryCards
          data={summary}
          loading={summaryLoading}
          selectedStatus={applied.status}
          onStatusPick={onSummaryStatusPick}
        />
        <SystemGridToolbar
          className="mb-0 shrink-0"
          pageSize={pageSize}
          onPageSizeChange={onPageSizeChange}
          page={page}
          totalPages={totalPages}
          total={total}
          rowCount={rows.length}
        />
        <SystemDataTable
          data={rows}
          columns={columns}
          getRowId={getRowId}
          loading={listLoading}
          error={listError ? '발행 결재 목록을 불러오지 못했습니다.' : null}
          onRetry={() => void refetchList()}
          emptyLabel="조건에 맞는 발행 신청이 없습니다."
          emptyDescription="콘텐츠에서 발행 신청을 하면 여기에 표시됩니다. 검색 조건을 바꿔 보세요."
          emptyAction={
            <Button type="button" variant="outline" size="sm" onClick={onReset}>
              검색 초기화
            </Button>
          }
          manualSorting
          sorting={sorting}
          onSortingChange={onSortingChange}
        />
      </div>

      <PaginationNumberBar
        className="shrink-0"
        page={page}
        totalPages={totalPages}
        total={total}
        onPageChange={setPage}
      />

      <DeployApprovalReviewModal
        open={deployModalOpen}
        requestId={deployModalRequestId}
        onClose={closeDeployModal}
        onResolved={() => setSearchSeq((n) => n + 1)}
      />
    </div>
  );
}
