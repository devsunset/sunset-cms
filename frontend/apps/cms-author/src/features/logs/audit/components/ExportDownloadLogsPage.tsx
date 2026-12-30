'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { useSystemAdminHeaderSetActions } from '@/features/admin-layout/lib/context/SystemAdminHeaderActionsContext';
import { buildExportDownloadLogColumns } from '@/features/logs/audit/components/table/ExportDownloadLogsColumns';
import { useExportDownloadLogs } from '@/features/logs/audit/hooks/useAuditLogs';
import {
  buildExportDownloadLogsBody,
  EXPORT_DOWNLOAD_MODE_OPTIONS,
  EXPORT_FILE_FORMAT_OPTIONS,
  EXPORT_SUCCESS_FILTER_OPTIONS,
  EXPORT_TYPE_FILTER_OPTIONS,
} from '@/features/logs/audit/services/audit-logs';
import {
  EMPTY_EXPORT_DOWNLOAD_FILTERS,
  type ExportDownloadLogFilterState,
  type ExportDownloadLogResponse,
} from '@/features/logs/audit/types';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import { ExportReasonDialog } from '@/shared/components/ExportReasonDialog';
import {
  DatetimeLocalField,
  SelectField,
  TextField as Field,
} from '@/shared/components/FilterControls';
import {
  PageSizeSearchRow,
  PaginationNumberBar,
  SystemGridToolbar,
} from '@/shared/components/ListPaging';
import { SystemDataTable } from '@/shared/components/SystemDataTable';
import { SystemFilterPanel } from '@/shared/components/SystemFilterPanel';
import {
  IconDownload,
  IconDownloadArchive,
} from '@/shared/components/UiIcons';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';
import {
  exportReasonDialogTitle,
  runExportPost,
} from '@/shared/lib/export-download';
import {
  clampPageSize,
  DEFAULT_PAGE_SIZE,
  type PageSizeOption,
} from '@/shared/lib/pagination';

import { Button } from '@sunset/ui';
import type { SortingState } from '@tanstack/react-table';

/** 검색 조건은 6단 그리드로 한 번에 표시. */
export function ExportDownloadLogsPage() {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<PageSizeOption>(DEFAULT_PAGE_SIZE);
  const [draft, setDraft] = useState<ExportDownloadLogFilterState>(
    EMPTY_EXPORT_DOWNLOAD_FILTERS,
  );
  const [applied, setApplied] = useState<ExportDownloadLogFilterState>(
    EMPTY_EXPORT_DOWNLOAD_FILTERS,
  );
  /** 검색·초기화 클릭 시 증가 → queryKey 변경으로 동일 조건도 재조회 */
  const [searchSeq, setSearchSeq] = useState(0);
  const [exportOpen, setExportOpen] = useState<'page' | 'all' | null>(null);
  const [sorting, setSorting] = useState<SortingState>([]);

  const { session } = useRbacSession();
  const canExport = canPermission(
    session,
    'DOWNLOAD_EXPORT_LOG',
    'EXPORT_EXCEL',
  );
  const setActions = useSystemAdminHeaderSetActions();

  const getRowId = useCallback(
    (row: ExportDownloadLogResponse) => String(row.id),
    [],
  );

  const exportColumns = useMemo(() => buildExportDownloadLogColumns(), []);

  const serverSort = useMemo(() => {
    const first = sorting[0];
    if (first == null) {
      return null;
    }
    return { sortBy: first.id, sortDir: first.desc ? 'desc' : 'asc' } as const;
  }, [sorting]);

  const { data, isLoading, error, refetch } = useExportDownloadLogs(
    page,
    pageSize,
    applied,
    searchSeq,
    serverSort,
  );
  useToastQueryError(error, {
    title: '다운로드 이력 목록을 불러오지 못했습니다',
  });
  const listData = data?.success ? data.data : null;
  /** `?? []` 매 렌더 새 배열 → TanStack Table 무한 갱신 방지 */
  const rows = useMemo(
    (): readonly ExportDownloadLogResponse[] => listData?.items ?? [],
    [listData],
  );
  const total = listData?.total ?? 0;
  const totalPages = pageSize > 0 ? Math.ceil(total / pageSize) || 1 : 1;

  useEffect(() => {
    if (!canExport) {
      setActions(null);
      return;
    }
    setActions(
      <div className="flex flex-nowrap items-center justify-end gap-1.5 sm:gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-lg"
          onClick={() => setExportOpen('page')}
        >
          <IconDownload />
          <span className="whitespace-nowrap">다운로드</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-lg"
          onClick={() => setExportOpen('all')}
        >
          <IconDownloadArchive />
          <span className="whitespace-nowrap"><span className="hidden sm:inline">전체 </span>다운로드</span>
        </Button>
      </div>,
    );
    return () => setActions(null);
  }, [canExport, setActions]);

  useEffect(() => {
    if (total === 0) return;
    if (page >= totalPages) {
      setPage(Math.max(0, totalPages - 1));
    }
  }, [total, totalPages, page]);

  const setField = (key: keyof ExportDownloadLogFilterState, v: string) => {
    setDraft((prev: ExportDownloadLogFilterState) => ({ ...prev, [key]: v }));
  };

  const onSearch = () => {
    setPage(0);
    setApplied(draft);
    setSearchSeq((n) => n + 1);
  };

  const onReset = () => {
    setDraft(EMPTY_EXPORT_DOWNLOAD_FILTERS);
    setPage(0);
    setApplied(EMPTY_EXPORT_DOWNLOAD_FILTERS);
    setSearchSeq((n) => n + 1);
  };

  const onPageSizeChange = (next: number) => {
    setPage(0);
    setPageSize(clampPageSize(next));
  };

  return (
    <div className="flex w-full flex-col gap-4">
      <SystemFilterPanel className="shrink-0" onEnterSearch={onSearch}>
        <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-3 lg:grid-cols-6">
          <SelectField
            label="내보내기 유형"
            value={draft.exportType}
            onChange={(v) => setField('exportType', v)}
            options={EXPORT_TYPE_FILTER_OPTIONS}
          />
          <SelectField
            label="성공 여부"
            value={draft.success}
            onChange={(v) => setField('success', v)}
            options={EXPORT_SUCCESS_FILTER_OPTIONS}
          />
          <Field
            label="사용자ID"
            value={draft.usernameContains}
            onChange={(v) => setField('usernameContains', v)}
            placeholder="부분 일치"
          />
          <DatetimeLocalField
            label="실행 시각 · 시작"
            value={draft.from}
            onChange={(v) => setField('from', v)}
            timePreset="start"
          />
          <DatetimeLocalField
            label="실행 시각 · 끝"
            value={draft.to}
            onChange={(v) => setField('to', v)}
            timePreset="end"
          />
          <Field
            label="역할"
            value={draft.roleNameContains}
            onChange={(v) => setField('roleNameContains', v)}
            placeholder="부분 일치"
          />
          <Field
            label="ID"
            value={draft.id}
            onChange={(v) => setField('id', v)}
            placeholder="숫자"
          />
          <Field
            label="사용자 ID(로그인)"
            value={draft.userId}
            onChange={(v) => setField('userId', v)}
            placeholder="로그인 ID"
          />
          <SelectField
            label="모드"
            value={draft.downloadMode}
            onChange={(v) => setField('downloadMode', v)}
            options={EXPORT_DOWNLOAD_MODE_OPTIONS}
          />
          <SelectField
            label="포맷"
            value={draft.fileFormat}
            onChange={(v) => setField('fileFormat', v)}
            options={EXPORT_FILE_FORMAT_OPTIONS}
          />
          <Field
            label="건수 (정확히 일치)"
            value={draft.rowCountEq}
            onChange={(v) => setField('rowCountEq', v)}
            placeholder="숫자"
          />
          <Field
            label="임계값 · 최소(이상)"
            value={draft.thresholdMin}
            onChange={(v) => setField('thresholdMin', v)}
            placeholder="숫자"
          />
          <Field
            label="임계값 · 최대(이하)"
            value={draft.thresholdMax}
            onChange={(v) => setField('thresholdMax', v)}
            placeholder="숫자"
          />
          <Field
            label="다운로드 사유"
            value={draft.reasonContains}
            onChange={(v) => setField('reasonContains', v)}
            placeholder="부분 일치"
          />
          <Field
            label="필터 스냅샷"
            value={draft.filterSnapshotContains}
            onChange={(v) => setField('filterSnapshotContains', v)}
            placeholder="JSON 일부 · 부분 일치"
          />
          <PageSizeSearchRow
            variant="system"
            onReset={onReset}
            inline
            className="md:col-span-3 md:col-start-1 lg:col-span-3 lg:col-start-4 lg:justify-self-end"
          />
        </div>
      </SystemFilterPanel>

      <div className="flex flex-col gap-3">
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
          columns={exportColumns}
          getRowId={getRowId}
          loading={isLoading}
          error={error ? '다운로드 이력 목록을 불러오지 못했습니다.' : null}
          onRetry={() => void refetch()}
          emptyLabel="조건에 맞는 다운로드 이력이 없습니다."
          emptyDescription="내보내기를 실행하면 이력이 여기에 쌓입니다. 검색 조건을 바꿔 보세요."
          emptyAction={
            <Button type="button" variant="outline" size="sm" onClick={onReset}>
              검색 초기화
            </Button>
          }
          sorting={sorting}
          onSortingChange={(next) => {
            setPage(0);
            setSorting(next);
          }}
          manualSorting
        />
      </div>

      <PaginationNumberBar
        className="shrink-0"
        page={page}
        totalPages={totalPages}
        total={total}
        onPageChange={setPage}
      />

      <ExportReasonDialog
        open={exportOpen != null}
        title={exportReasonDialogTitle(exportOpen)}
        thresholdHint="설정된 건수 임계값 이상이면 CSV, 미만이면 XLSX로 제공됩니다."
        onClose={() => setExportOpen(null)}
        onConfirm={async (reason) => {
          if (exportOpen == null) return;
          const mode = exportOpen === 'page' ? 'PAGE' : 'FILTERED_ALL';
          await runExportPost(
            '/api/admin/logs/export-download-logs/export',
            buildExportDownloadLogsBody({
              mode,
              reason,
              page,
              pageSize,
              filters: applied,
            }),
          );
        }}
      />
    </div>
  );
}
