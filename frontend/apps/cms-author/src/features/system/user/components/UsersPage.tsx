'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';

import { useSystemAdminHeaderSetActions } from '@/features/admin-layout/lib/context/SystemAdminHeaderActionsContext';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import { buildUsersAdminColumns } from '@/features/system/user/components/table/UsersAdminColumns';
import {
  useAdminDepartmentOptions,
  useDeleteAdminUser,
} from '@/features/system/user/hooks/useAdminUserDetail';
import { useAdminUsers } from '@/features/system/user/hooks/useAdminUsers';
import {
  buildUserExportBody,
  USER_ACCOUNT_STATUS_OPTIONS,
  USER_ROLE_NAME_OPTIONS,
} from '@/features/system/user/services/users';
import {
  type AdminUserResponse,
  EMPTY_USER_FILTERS,
  type UserAdminFilterState,
} from '@/features/system/user/types';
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
  IconPlus,
} from '@/shared/components/UiIcons';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';
import { confirmAction } from '@/shared/lib/confirm-action';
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

/** 메뉴「사용자 관리」(`/admin/system/users`) 화면 */
export function UsersPage() {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<PageSizeOption>(DEFAULT_PAGE_SIZE);
  const [draft, setDraft] = useState<UserAdminFilterState>(EMPTY_USER_FILTERS);
  const [applied, setApplied] =
    useState<UserAdminFilterState>(EMPTY_USER_FILTERS);
  /** 검색·초기화 클릭 시 증가 → queryKey 변경으로 동일 조건도 재조회 */
  const [searchSeq, setSearchSeq] = useState(0);
  const [exportOpen, setExportOpen] = useState<'page' | 'all' | null>(null);
  const [sorting, setSorting] = useState<SortingState>([]);

  const { session, loading: rbacLoading, error: rbacError } = useRbacSession();
  const canExport = canPermission(session, 'USER_ADMIN', 'EXPORT_EXCEL');
  const canCreate = canPermission(session, 'USER_ADMIN', 'CREATE');
  const canRead = canPermission(session, 'USER_ADMIN', 'READ');
  const canDelete = canPermission(session, 'USER_ADMIN', 'DELETE');
  const { data: authSession } = useSession();
  const currentUserId = authSession?.user?.id ?? undefined;
  const { push: toast } = useToast();
  const deleteUserMutation = useDeleteAdminUser();
  const setActions = useSystemAdminHeaderSetActions();

  const getRowId = useCallback((row: AdminUserResponse) => row.userId, []);

  useEffect(() => {
    if (!canExport) {
      setActions(null);
      return;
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
  }, [canExport, setActions]);

  const serverSort = useMemo(() => {
    const first = sorting[0];
    if (first == null) {
      return null;
    }
    return { sortBy: first.id, sortDir: first.desc ? 'desc' : 'asc' } as const;
  }, [sorting]);

  const queryEnabled = !rbacLoading && canRead;
  const { data, isLoading, error, refetch } = useAdminUsers(
    page,
    pageSize,
    applied,
    searchSeq,
    serverSort,
    queryEnabled,
  );
  // 부서 ID처럼 사용자가 알 수 없는 조건 대신 부서명으로 고르게 한다(값은 부서 ID 유지).
  const { data: departmentOptions } = useAdminDepartmentOptions(queryEnabled);
  const departmentFilterOptions = useMemo(
    () => [
      { value: '', label: '(전체 부서)' },
      ...(departmentOptions ?? []).map((d) => ({
        value: String(d.id),
        label: d.name,
      })),
    ],
    [departmentOptions],
  );
  useToastQueryError(error, { title: '사용자 목록을 불러오지 못했습니다' });
  const listData = data?.success ? data.data : null;
  /** `?? []` 매 렌더 새 배열 → TanStack Table 무한 갱신 방지 */
  const rows = useMemo(() => listData?.items ?? [], [listData]);
  const total = listData?.total ?? 0;
  const totalPages = pageSize > 0 ? Math.ceil(total / pageSize) || 1 : 1;

  const onDeleteUser = useCallback(
    (row: AdminUserResponse) => {
      void (async () => {
        const ok = await confirmAction(
          `사용자를 삭제(탈퇴 처리)하시겠습니까?\n대상: ${row.userId}\n작성 이력은 보존되고 로그인은 차단됩니다.`,
        );
        if (!ok) return;
        try {
          await deleteUserMutation.mutateAsync(row.userId);
          toast({ title: '사용자를 삭제했습니다.', variant: 'success' });
          await refetch();
        } catch (err) {
          toast({
            title: '사용자 삭제 실패',
            description:
              err instanceof Error ? err.message : '요청에 실패했습니다.',
            variant: 'destructive',
          });
        }
      })();
    },
    [deleteUserMutation, refetch, toast],
  );

  const userColumns = useMemo(
    () =>
      buildUsersAdminColumns({
        canOpenDetail: canRead,
        onDeleteUser: canDelete ? onDeleteUser : undefined,
        currentUserId,
        deletingUserId: deleteUserMutation.isPending
          ? (deleteUserMutation.variables ?? null)
          : null,
        total,
        page,
        pageSize,
      }),
    [
      canRead,
      canDelete,
      onDeleteUser,
      currentUserId,
      deleteUserMutation.isPending,
      deleteUserMutation.variables,
      total,
      page,
      pageSize,
    ],
  );

  useEffect(() => {
    if (total === 0) return;
    if (page >= totalPages) {
      setPage(Math.max(0, totalPages - 1));
    }
  }, [total, totalPages, page]);

  const setField = (key: keyof UserAdminFilterState, v: string) => {
    setDraft((prev: UserAdminFilterState) => ({ ...prev, [key]: v }));
  };

  const onSearch = () => {
    setPage(0);
    setApplied(draft);
    setSearchSeq((n) => n + 1);
  };

  const onReset = () => {
    setDraft(EMPTY_USER_FILTERS);
    setPage(0);
    setApplied(EMPTY_USER_FILTERS);
    setSearchSeq((n) => n + 1);
  };

  const onPageSizeChange = (next: number) => {
    setPage(0);
    setPageSize(clampPageSize(next));
  };

  if (rbacLoading) {
    return <p className="text-sm text-slate-500">권한 확인 중…</p>;
  }

  if (rbacError) {
    return (
      <p className="text-sm text-slate-600">
        권한 정보를 표시할 수 없습니다. 잠시 후 다시 시도하세요.
      </p>
    );
  }

  // 직접 URL 접근 시에도 메뉴 숨김과 같은 기준으로 거부 화면을 보여준다.
  // (기존에는 검색 UI와 함께 "목록을 불러오지 못했습니다"만 떠서 권한 문제인지 알 수 없었다.)
  if (!canRead) {
    return (
      <p className="text-sm text-slate-600">
        이 페이지에 접근할 권한이 없습니다.
      </p>
    );
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <SystemFilterPanel className="shrink-0" onEnterSearch={onSearch}>
        <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-3 lg:grid-cols-6">
          <Field
            label="사용자ID"
            value={draft.userId}
            onChange={(v) => setField('userId', v)}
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
          <SelectField
            label="계정 상태"
            value={draft.accountStatus}
            onChange={(v) => setField('accountStatus', v)}
            options={USER_ACCOUNT_STATUS_OPTIONS}
          />
          <SelectField
            label="역할명"
            value={draft.roleName}
            onChange={(v) => setField('roleName', v)}
            options={USER_ROLE_NAME_OPTIONS}
          />
          <DatetimeLocalField
            label="가입·생성 시각 · 시작"
            value={draft.createdFrom}
            onChange={(v) => setField('createdFrom', v)}
            timePreset="start"
          />
          <DatetimeLocalField
            label="가입·생성 시각 · 끝"
            value={draft.createdTo}
            onChange={(v) => setField('createdTo', v)}
            timePreset="end"
          />
          <SelectField
            label="부서"
            value={draft.departmentId}
            onChange={(v) => setField('departmentId', v)}
            options={departmentFilterOptions}
          />
          <DatetimeLocalField
            label="마지막 로그인 · 시작"
            value={draft.lastLoginFrom}
            onChange={(v) => setField('lastLoginFrom', v)}
            timePreset="start"
          />
          <DatetimeLocalField
            label="마지막 로그인 · 끝"
            value={draft.lastLoginTo}
            onChange={(v) => setField('lastLoginTo', v)}
            timePreset="end"
          />
          <DatetimeLocalField
            label="계정 유효 기간 검색 · 시작"
            value={draft.validPeriodFrom}
            onChange={(v) => setField('validPeriodFrom', v)}
            timePreset="start"
          />
          <DatetimeLocalField
            label="계정 유효 기간 검색 · 끝"
            value={draft.validPeriodTo}
            onChange={(v) => setField('validPeriodTo', v)}
            timePreset="end"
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
          rightSlot={
            canCreate ? (
              <Button
                asChild
                variant="default"
                size="sm"
                className="rounded-lg"
              >
                <Link href="/admin/system/users/new">
                  <IconPlus className="mr-1 h-4 w-4" />
                  계정 추가
                </Link>
              </Button>
            ) : null
          }
        />
        <SystemDataTable
          data={rows}
          columns={userColumns}
          getRowId={getRowId}
          loading={isLoading}
          error={error ? '사용자 목록을 불러오지 못했습니다.' : null}
          onRetry={() => void refetch()}
          emptyLabel="조건에 맞는 사용자가 없습니다."
          emptyDescription="검색 조건을 바꾸거나 초기화해 보세요."
          emptyAction={
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onReset}
              >
                검색 초기화
              </Button>
              {canCreate ? (
                <Button asChild size="sm">
                  <Link href="/admin/system/users/new">계정 추가</Link>
                </Button>
              ) : null}
            </>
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
            '/api/admin/system/users/export',
            buildUserExportBody(mode, reason, page, pageSize, applied),
          );
        }}
      />
    </div>
  );
}
