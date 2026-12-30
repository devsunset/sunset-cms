'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { useSystemAdminHeaderSetActions } from '@/features/admin-layout/lib/context/SystemAdminHeaderActionsContext';
import { buildAuditLogColumns } from '@/features/logs/audit/components/table/AuditLogsColumns';
import { useAuditLogs } from '@/features/logs/audit/hooks/useAuditLogs';
import {
  AUDIT_ACCESS_TYPE_OPTIONS,
  AUDIT_HTTP_METHOD_OPTIONS,
  AUDIT_RESOURCE_TYPE_OPTIONS,
  AUDIT_RESPONSE_STATUS_OPTIONS,
  AUDIT_ROLE_OPTIONS,
  AUDIT_SUCCESS_OPTIONS,
  buildAuditExportBody,
} from '@/features/logs/audit/services/audit-logs';
import {
  type AuditLogFilterState,
  type AuditLogResponse,
  type AuditLogScopeParam,
  EMPTY_AUDIT_FILTERS,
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
import { ModalShell } from '@/shared/components/ModalShell';
import { SystemDataTable } from '@/shared/components/SystemDataTable';
import { SystemFilterPanel } from '@/shared/components/SystemFilterPanel';
import { useToast } from '@/shared/components/toast/ToastProvider';
import {
  IconDownload,
  IconDownloadArchive,
  IconX,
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

import { apiFetchJson } from '@sunset/api-common';
import { Button } from '@sunset/ui';
import type { SortingState } from '@tanstack/react-table';

type StackTraceModalState = Readonly<{
  logId: number;
  body: string;
}>;

type SnapshotModalState = Readonly<{
  logId: number;
  requestText: string;
  responseText: string;
}>;

function formatSnapshotText(raw: string | null | undefined): string {
  if (raw == null || raw.trim().length === 0) {
    return '(없음)';
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return raw;
  }
}

type AuditLogsPageProps = Readonly<{
  /** work: 로그인·로그아웃 제외(작업 로그), access: 로그인·로그아웃만 */
  variant?: 'work' | 'access';
}>;

type AuditLogsFiltersProps = Readonly<{
  variant: 'work' | 'access';
  draft: AuditLogFilterState;
  onSetField: (key: keyof AuditLogFilterState, v: string) => void;
  onEnterSearch: () => void;
  onReset: () => void;
}>;

function AuditLogsFilters({
  variant,
  draft,
  onSetField,
  onEnterSearch,
  onReset,
}: AuditLogsFiltersProps) {
  const isAccess = variant === 'access';
  return (
    <SystemFilterPanel className="shrink-0" onEnterSearch={onEnterSearch}>
      <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-3 lg:grid-cols-6">
        <Field
          label="사용자ID"
          value={draft.username}
          onChange={(v) => onSetField('username', v)}
          placeholder="예: admin"
        />
        {isAccess ? (
          <SelectField
            label="유형"
            value={draft.accessType}
            onChange={(v) => onSetField('accessType', v)}
            options={AUDIT_ACCESS_TYPE_OPTIONS}
          />
        ) : (
          <Field
            label="작업 유형"
            value={draft.actionType}
            onChange={(v) => onSetField('actionType', v)}
            placeholder="예: ContentController#list"
          />
        )}
        <SelectField
          label="성공 여부"
          value={draft.success}
          onChange={(v) => onSetField('success', v)}
          options={AUDIT_SUCCESS_OPTIONS}
        />
        <DatetimeLocalField
          label="기록 시각 · 시작"
          value={draft.from}
          onChange={(v) => onSetField('from', v)}
          timePreset="start"
        />
        <DatetimeLocalField
          label="기록 시각 · 끝"
          value={draft.to}
          onChange={(v) => onSetField('to', v)}
          timePreset="end"
        />
        <Field
          label="사용자명"
          value={draft.cmsUsername}
          onChange={(v) => onSetField('cmsUsername', v)}
          placeholder="사용자명 일부"
        />
        <SelectField
          label="역할 (정확히 일치)"
          value={draft.role}
          onChange={(v) => onSetField('role', v)}
          options={AUDIT_ROLE_OPTIONS}
        />
        {isAccess ? null : (
          <SelectField
            label="HTTP 메서드"
            value={draft.httpMethod}
            onChange={(v) => onSetField('httpMethod', v)}
            options={AUDIT_HTTP_METHOD_OPTIONS}
          />
        )}
        {isAccess ? null : (
          <SelectField
            label="리소스 유형"
            value={draft.resourceType}
            onChange={(v) => onSetField('resourceType', v)}
            options={AUDIT_RESOURCE_TYPE_OPTIONS}
          />
        )}
        <Field
          label="리소스 ID"
          value={draft.resourceId}
          onChange={(v) => onSetField('resourceId', v)}
        />
        {isAccess ? null : (
          <Field
            label="리소스 슬러그"
            value={draft.resourceSlug}
            onChange={(v) => onSetField('resourceSlug', v)}
          />
        )}
        {isAccess ? null : (
          <Field
            label="요청 URI"
            value={draft.requestUri}
            onChange={(v) => onSetField('requestUri', v)}
          />
        )}
        <Field
          label="클라이언트 IP"
          value={draft.clientIp}
          onChange={(v) => onSetField('clientIp', v)}
        />
        <Field
          label="User-Agent"
          value={draft.userAgent}
          onChange={(v) => onSetField('userAgent', v)}
        />
        <SelectField
          label="HTTP 응답 코드"
          value={draft.responseStatus}
          onChange={(v) => onSetField('responseStatus', v)}
          options={AUDIT_RESPONSE_STATUS_OPTIONS}
        />
        <Field
          label="추적 ID"
          value={draft.traceId}
          onChange={(v) => onSetField('traceId', v)}
        />
        <Field
          label="에러 코드"
          value={draft.errorCode}
          onChange={(v) => onSetField('errorCode', v)}
        />
        <Field
          label="에러 메시지"
          value={draft.errorMessage}
          onChange={(v) => onSetField('errorMessage', v)}
        />
        <PageSizeSearchRow
          variant="system"
          onReset={onReset}
          inline
          className="md:col-span-3 md:col-start-1 lg:col-span-3 lg:col-start-4 lg:justify-self-end"
        />
      </div>
    </SystemFilterPanel>
  );
}

export function AuditLogsPage({
  variant = 'work',
}: AuditLogsPageProps) {
  const auditScope: AuditLogScopeParam =
    variant === 'access' ? 'ACCESS' : 'ALL';
  const listFailTitle =
    variant === 'access'
      ? '접근 로그 목록을 불러오지 못했습니다'
      : '감사 로그 목록을 불러오지 못했습니다';
  const detailFailTitle =
    variant === 'access'
      ? '접근 로그를 불러오지 못했습니다'
      : '감사 로그를 불러오지 못했습니다';
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<PageSizeOption>(DEFAULT_PAGE_SIZE);
  const [draft, setDraft] = useState<AuditLogFilterState>(EMPTY_AUDIT_FILTERS);
  const [applied, setApplied] =
    useState<AuditLogFilterState>(EMPTY_AUDIT_FILTERS);
  /** 검색·초기화 클릭 시 증가 → queryKey 변경으로 동일 조건도 재조회 */
  const [searchSeq, setSearchSeq] = useState(0);
  const [stackTraceModal, setStackTraceModal] =
    useState<StackTraceModalState | null>(null);
  const [snapshotModal, setSnapshotModal] = useState<SnapshotModalState | null>(
    null,
  );
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const [exportOpen, setExportOpen] = useState<'page' | 'all' | null>(null);
  const [sorting, setSorting] = useState<SortingState>([]);
  const { push: toast } = useToast();
  const { session } = useRbacSession();
  const canExport = canPermission(session, 'AUDIT_LOG', 'EXPORT_EXCEL');
  const setActions = useSystemAdminHeaderSetActions();

  const getRowId = useCallback((row: AuditLogResponse) => String(row.id), []);

  const openStackTraceModal = useCallback((logId: number, body: string) => {
    setStackTraceModal({ logId, body });
  }, []);

  const openSnapshotModal = useCallback(
    (logId: number) => {
      void (async () => {
        setSnapshotLoading(true);
        setSnapshotModal({
          logId,
          requestText: '불러오는 중…',
          responseText: '불러오는 중…',
        });
        try {
          const r = await apiFetchJson<AuditLogResponse>(
            `/api/admin/logs/audit-logs/${logId}`,
          );
          if (!r.success || r.data == null) {
            toast({
              title: detailFailTitle,
              description: r.message ?? '요청이 실패했습니다.',
              variant: 'destructive',
            });
            setSnapshotModal(null);
            return;
          }
          setSnapshotModal({
            logId,
            requestText: formatSnapshotText(r.data.requestSnapshot),
            responseText: formatSnapshotText(r.data.responseSnapshot),
          });
        } catch (e) {
          toast({
            title: detailFailTitle,
            description: e instanceof Error ? e.message : '네트워크 오류',
            variant: 'destructive',
          });
          setSnapshotModal(null);
        } finally {
          setSnapshotLoading(false);
        }
      })();
    },
    [detailFailTitle, toast],
  );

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
          <span className="whitespace-nowrap">전체 다운로드</span>
        </Button>
      </div>,
    );
    return () => setActions(null);
  }, [canExport, setActions]);

  const serverSort = useMemo(() => {
    const first = sorting[0];
    if (first == null) {
      return null;
    }
    return { sortBy: first.id, sortDir: first.desc ? 'desc' : 'asc' } as const;
  }, [sorting]);

  const { data, isLoading, error, refetch } = useAuditLogs(
    page,
    pageSize,
    applied,
    searchSeq,
    serverSort,
    auditScope,
  );
  useToastQueryError(error, { title: listFailTitle });
  const listData = data?.success ? data.data : null;
  /** `?? []` 매 렌더 새 배열 → TanStack Table 무한 갱신 방지 */
  const rows = useMemo(() => listData?.items ?? [], [listData]);
  const total = listData?.total ?? 0;
  const totalPages = pageSize > 0 ? Math.ceil(total / pageSize) || 1 : 1;

  const auditColumns = useMemo(
    () =>
      buildAuditLogColumns(openStackTraceModal, openSnapshotModal, {
        maskClientIp: variant === 'access',
        maskUserAgent: variant === 'access',
        total,
        page,
        pageSize,
      }),
    [openStackTraceModal, openSnapshotModal, variant, total, page, pageSize],
  );

  useEffect(() => {
    if (total === 0) return;
    if (page >= totalPages) {
      setPage(Math.max(0, totalPages - 1));
    }
  }, [total, totalPages, page]);

  const setField = (key: keyof AuditLogFilterState, v: string) => {
    setDraft((prev: AuditLogFilterState) => ({ ...prev, [key]: v }));
  };

  const onSearch = () => {
    setPage(0);
    setApplied(draft);
    setSearchSeq((n) => n + 1);
  };

  const onReset = () => {
    setDraft(EMPTY_AUDIT_FILTERS);
    setPage(0);
    setApplied(EMPTY_AUDIT_FILTERS);
    setSearchSeq((n) => n + 1);
  };

  const onPageSizeChange = (next: number) => {
    setPage(0);
    setPageSize(clampPageSize(next));
  };

  return (
    <div className="flex w-full flex-col gap-4">
      <AuditLogsFilters
        variant={variant}
        draft={draft}
        onSetField={setField}
        onEnterSearch={onSearch}
        onReset={onReset}
      />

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
          columns={auditColumns}
          getRowId={getRowId}
          loading={isLoading}
          error={error ? `${listFailTitle}.` : null}
          onRetry={() => void refetch()}
          emptyLabel="조건에 맞는 로그가 없습니다."
          emptyDescription="기간이나 검색 조건을 넓혀 보세요."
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
            '/api/admin/logs/audit-logs/export',
            buildAuditExportBody(
              mode,
              reason,
              page,
              pageSize,
              applied,
              auditScope,
              serverSort,
            ),
          );
        }}
      />

      <ModalShell
        open={snapshotModal != null}
        ariaLabelledBy="audit-snapshot-title"
        onClose={() => setSnapshotModal(null)}
        innerClassName="w-[min(100vw-2rem,56rem)] max-w-[calc(100vw-2rem)]"
      >
        {snapshotModal == null ? null : (
          <div className="flex max-h-[88vh] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <h2
                id="audit-snapshot-title"
                className="text-sm font-semibold text-slate-900"
              >
                요청/응답 스냅샷 · 로그 #{snapshotModal.logId}
              </h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                disabled={snapshotLoading}
                onClick={() => setSnapshotModal(null)}
              >
                <IconX />
                닫기
              </Button>
            </div>
            <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto overscroll-contain scroll-pb-8 px-4 pb-8 pt-4">
              <div className="flex min-h-0 flex-col gap-1">
                <label
                  htmlFor={`audit-req-${snapshotModal.logId}`}
                  className="text-xs font-medium text-slate-600"
                >
                  요청
                </label>
                <textarea
                  id={`audit-req-${snapshotModal.logId}`}
                  readOnly
                  rows={12}
                  className="min-h-[12rem] w-full resize-y rounded-md border border-slate-200 bg-slate-50/80 px-3 py-2 font-mono text-[11px] leading-relaxed text-slate-800"
                  value={snapshotModal.requestText}
                />
              </div>
              <div className="flex min-h-0 flex-col gap-1">
                <label
                  htmlFor={`audit-res-${snapshotModal.logId}`}
                  className="text-xs font-medium text-slate-600"
                >
                  응답
                </label>
                <textarea
                  id={`audit-res-${snapshotModal.logId}`}
                  readOnly
                  rows={12}
                  className="min-h-[12rem] w-full resize-y rounded-md border border-slate-200 bg-slate-50/80 px-3 py-2 font-mono text-[11px] leading-relaxed text-slate-800"
                  value={snapshotModal.responseText}
                />
              </div>
            </div>
          </div>
        )}
      </ModalShell>

      <ModalShell
        open={stackTraceModal != null}
        ariaLabelledBy="audit-stacktrace-title"
        onClose={() => setStackTraceModal(null)}
        innerClassName="w-[min(100vw-2rem,48rem)] max-w-[calc(100vw-2rem)]"
      >
        {stackTraceModal == null ? null : (
          <div className="flex max-h-[85vh] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <h2
                id="audit-stacktrace-title"
                className="text-sm font-semibold text-slate-900"
              >
                stack trace · 로그 #{stackTraceModal.logId}
              </h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={() => setStackTraceModal(null)}
              >
                <IconX />
                닫기
              </Button>
            </div>
            <pre className="min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain scroll-pb-8 whitespace-pre-wrap break-words px-4 pb-8 pt-4 text-left font-mono text-[11px] leading-relaxed text-slate-800">
              {stackTraceModal.body}
            </pre>
          </div>
        )}
      </ModalShell>
    </div>
  );
}
