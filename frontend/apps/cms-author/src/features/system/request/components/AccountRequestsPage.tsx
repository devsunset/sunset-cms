'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { useSystemAdminHeaderSetActions } from '@/features/admin-layout/lib/context/SystemAdminHeaderActionsContext';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import { buildAccountRequestColumns } from '@/features/system/request/components/table/AccountRequestsColumns';
import { useAccountRequests } from '@/features/system/request/hooks/useAccountRequests';
import { buildAccountRequestExportBody } from '@/features/system/request/services/account-request-export';
import {
  ACCOUNT_REQUEST_STATUS_OPTIONS,
  type AccountRequestFilterState,
  type AccountRequestResponse,
  EMPTY_ACCOUNT_REQUEST_FILTERS,
} from '@/features/system/request/types';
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
import { useToast } from '@/shared/components/toast/ToastProvider';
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

/** 계정 신청 목록 (`/admin/system/requests`) */
export function AccountRequestsPage() {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<PageSizeOption>(DEFAULT_PAGE_SIZE);
  const [draft, setDraft] = useState<AccountRequestFilterState>(
    EMPTY_ACCOUNT_REQUEST_FILTERS,
  );
  const [applied, setApplied] = useState<AccountRequestFilterState>(
    EMPTY_ACCOUNT_REQUEST_FILTERS,
  );
  const [searchSeq, setSearchSeq] = useState(0);
  const [exportOpen, setExportOpen] = useState<'page' | 'all' | null>(null);

  const setActions = useSystemAdminHeaderSetActions();
  const { push: toast } = useToast();
  const { session } = useRbacSession();
  const canRead = canPermission(session, 'ACCOUNT_REQUEST', 'READ');
  const canExportExcel = canPermission(
    session,
    'ACCOUNT_REQUEST',
    'EXPORT_EXCEL',
  );

  useEffect(() => {
    if (!canExportExcel) {
      setActions(null);
      return () => setActions(null);
    }

    setActions(
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-lg"
          onClick={() => setExportOpen('page')}
        >
          <IconDownload />
          다운로드
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-lg"
          onClick={() => setExportOpen('all')}
        >
          <IconDownloadArchive />
          전체 다운로드
        </Button>
      </div>,
    );
    return () => setActions(null);
  }, [canExportExcel, setActions]);

  const getRowId = useCallback((row: AccountRequestResponse) => String(row.id), []);

  const columns = useMemo(
    () => buildAccountRequestColumns({ canOpenDetail: canRead }),
    [canRead],
  );

  const { data, isLoading, error, refetch } = useAccountRequests(
    page,
    pageSize,
    applied,
    searchSeq,
  );
  useToastQueryError(error, { title: '계정 신청 목록을 불러오지 못했습니다' });
  const listData = data?.success ? data.data : null;
  const rows = useMemo(
    (): readonly AccountRequestResponse[] => listData?.items ?? [],
    [listData],
  );
  const total = listData?.total ?? 0;
  const totalPages = pageSize > 0 ? Math.ceil(total / pageSize) || 1 : 1;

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

  const setField = (key: keyof AccountRequestFilterState, v: string) => {
    setDraft((prev) => ({ ...prev, [key]: v }));
  };

  const onReset = () => {
    setDraft(EMPTY_ACCOUNT_REQUEST_FILTERS);
    setPage(0);
    setApplied(EMPTY_ACCOUNT_REQUEST_FILTERS);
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
            label="상태"
            value={draft.status}
            onChange={(v) => setField('status', v)}
            options={[...ACCOUNT_REQUEST_STATUS_OPTIONS]}
          />
          <Field
            label="사용자ID"
            value={draft.requestedUserid}
            onChange={(v) => setField('requestedUserid', v)}
          />
          <Field
            label="사용자명"
            value={draft.username}
            onChange={(v) => setField('username', v)}
          />
          <Field
            label="이메일"
            value={draft.email}
            onChange={(v) => setField('email', v)}
          />
          <DatetimeLocalField
            label="신청일시 · 시작"
            value={draft.createdFrom}
            onChange={(v) => setField('createdFrom', v)}
            timePreset="start"
          />
          <DatetimeLocalField
            label="신청일시 · 끝"
            value={draft.createdTo}
            onChange={(v) => setField('createdTo', v)}
            timePreset="end"
          />
          <PageSizeSearchRow
            variant="system"
            onReset={onReset}
            inline
            className="md:col-span-3 lg:col-span-6"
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
        />
        <SystemDataTable
          data={rows}
          columns={columns}
          getRowId={getRowId}
          loading={isLoading}
          error={error ? '계정 신청 목록을 불러오지 못했습니다.' : null}
          onRetry={() => void refetch()}
          emptyLabel="조건에 맞는 신청이 없습니다."
          emptyDescription="새 신청이 접수되면 여기에 표시됩니다. 검색 조건을 바꿔 보세요."
          emptyAction={
            <Button type="button" variant="outline" size="sm" onClick={onReset}>
              검색 초기화
            </Button>
          }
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
          try {
            await runExportPost(
              '/api/admin/system/requests/export',
              buildAccountRequestExportBody(
                mode,
                reason,
                page,
                pageSize,
                applied,
              ),
            );
          } catch (e) {
            toast({
              title: '다운로드에 실패했습니다',
              description: e instanceof Error ? e.message : '요청 실패',
              variant: 'destructive',
            });
          }
        }}
      />
    </div>
  );
}
