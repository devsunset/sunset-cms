'use client';

import { useEffect, useMemo, useState } from 'react';

import { GroupMembersModal } from '@/features/system/groups/components/GroupMembersModal';
import { GroupPermissionsModal } from '@/features/system/groups/components/GroupPermissionsModal';
import {
  useAdminGroups,
  useCreateAdminGroup,
  useDeleteAdminGroup,
  usePatchAdminGroup,
} from '@/features/system/groups/hooks/useAdminGroups';
import type { GroupResponse } from '@/features/system/groups/types';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import { AdminScrollableModalCard } from '@/shared/components/AdminScrollableModalCard';
import {
  FILTER_CONTROL_CLASS,
  SelectField,
  TextField,
} from '@/shared/components/FilterControls';
import {
  PageSizeSearchRow,
  PaginationNumberBar,
  SystemGridToolbar,
} from '@/shared/components/ListPaging';
import { ModalShell } from '@/shared/components/ModalShell';
import { SystemDataTable } from '@/shared/components/SystemDataTable';
import { SystemFilterPanel } from '@/shared/components/SystemFilterPanel';
import { TableCellText } from '@/shared/components/TableCellText';
import { useToast } from '@/shared/components/toast/ToastProvider';
import {
  IconPencil,
  IconPlus,
  IconSave,
  IconTrash,
  IconX,
} from '@/shared/components/UiIcons';
import { alertAction, confirmAction } from '@/shared/lib/confirm-action';
import {
  clampPageSize,
  DEFAULT_PAGE_SIZE,
  descendingListNo,
  type PageSizeOption,
} from '@/shared/lib/pagination';
import { type SystemColumnDef } from '@/shared/lib/system-table';

import { Button, formatDateTimeDisplay } from '@sunset/ui';
import type { SortingState } from '@tanstack/react-table';

const CODE_PATTERN = /^[A-Z_]{1,49}$/;

type GroupFilters = Readonly<{ searchText: string; enabled: string }>;
const EMPTY_FILTERS: GroupFilters = { searchText: '', enabled: '' };

type GroupForm = {
  code: string;
  name: string;
  description: string;
  enabled: string;
  sortOrder: string;
};
const EMPTY_FORM: GroupForm = {
  code: '',
  name: '',
  description: '',
  enabled: 'true',
  sortOrder: '',
};

function EnabledBadge({ enabled }: Readonly<{ enabled: boolean }>) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
        enabled
          ? 'bg-muted text-foreground ring-1 ring-emerald-600/15'
          : 'bg-slate-100 text-slate-700 ring-1 ring-slate-500/15'
      }`}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70"
        aria-hidden
      />
      {enabled ? '사용' : '미사용'}
    </span>
  );
}

function errorMessage(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback;
}

/** 메뉴「그룹(테넌트) 관리」(`/admin/system/groups`) 화면 */
export function GroupsPage() {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<PageSizeOption>(DEFAULT_PAGE_SIZE);
  const [draft, setDraft] = useState<GroupFilters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<GroupFilters>(EMPTY_FILTERS);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<GroupResponse | null>(null);
  const [form, setForm] = useState<GroupForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [membersGroup, setMembersGroup] = useState<GroupResponse | null>(null);
  const [permissionsGroup, setPermissionsGroup] = useState<GroupResponse | null>(
    null,
  );

  const { session } = useRbacSession();
  const canCreate = canPermission(session, 'GROUP_COMPANY', 'CREATE');
  const canUpdate = canPermission(session, 'GROUP_COMPANY', 'UPDATE');
  const canDelete = canPermission(session, 'GROUP_COMPANY', 'DELETE');
  const canReadUsers = canPermission(session, 'USER_ADMIN', 'READ');
  const canRbacUpdate = canPermission(session, 'RBAC_ADMIN', 'UPDATE');
  const { push: toast } = useToast();

  const serverSort = useMemo(() => {
    const first = sorting[0];
    if (first == null) return null;
    return {
      sortBy: first.id,
      sortDir: first.desc ? ('desc' as const) : ('asc' as const),
    };
  }, [sorting]);

  const { data, isLoading, error, refetch } = useAdminGroups({
    enabled: applied.enabled === '' ? undefined : applied.enabled === 'true',
    searchText: applied.searchText,
    sortBy: serverSort?.sortBy,
    sortDir: serverSort?.sortDir,
    page,
    size: pageSize,
  });
  const rows = useMemo(() => data?.items ?? [], [data]);
  const total = data?.total ?? 0;
  const totalPages = pageSize > 0 ? Math.ceil(total / pageSize) || 1 : 1;

  useEffect(() => {
    if (total === 0) return;
    if (page >= totalPages) setPage(Math.max(0, totalPages - 1));
  }, [total, totalPages, page]);

  const createGroup = useCreateAdminGroup();
  const patchGroup = usePatchAdminGroup();
  const deleteGroup = useDeleteAdminGroup();
  const saving = createGroup.isPending || patchGroup.isPending;

  const onSearch = () => {
    setPage(0);
    setApplied(draft);
  };
  const onReset = () => {
    setDraft(EMPTY_FILTERS);
    setPage(0);
    setApplied(EMPTY_FILTERS);
  };

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  };
  const openEdit = (row: GroupResponse) => {
    setEditing(row);
    setForm({
      code: row.code,
      name: row.name,
      description: row.description ?? '',
      enabled: row.enabled ? 'true' : 'false',
      sortOrder: String(row.sortOrder),
    });
    setFormError(null);
    setFormOpen(true);
  };

  const submitForm = async () => {
    const code = form.code.trim().toUpperCase();
    const name = form.name.trim();
    if (editing == null && !CODE_PATTERN.test(code)) {
      setFormError(
        '그룹 코드는 대문자 영문과 언더스코어(_)만 사용할 수 있습니다. (1~49자, 예: SALES_TEAM)',
      );
      return;
    }
    if (name.length === 0) {
      setFormError('그룹명을 입력하세요.');
      return;
    }
    const sortText = form.sortOrder.trim();
    let sortOrder: number | null = null;
    if (sortText.length > 0) {
      sortOrder = Number(sortText);
      if (!Number.isInteger(sortOrder) || sortOrder < 0) {
        setFormError('정렬 순서는 0 이상의 정수여야 합니다.');
        return;
      }
    }
    if (editing != null && sortOrder == null) {
      setFormError('정렬 순서를 입력하세요.');
      return;
    }
    const enabled = form.enabled === 'true';
    if (
      editing != null &&
      editing.enabled &&
      !enabled &&
      editing.memberCount > 0
    ) {
      const ok = await confirmAction(
        `그룹을 미사용으로 바꾸시겠습니까?\n소속 사용자 ${editing.memberCount}명은 이 그룹의 자산에 접근할 수 없게 되고 그룹 권한도 적용되지 않으며, 신규 소속·업로드도 막힙니다.`,
      );
      if (!ok) return;
    }
    setFormError(null);
    try {
      if (editing == null) {
        await createGroup.mutateAsync({
          code,
          name,
          description: form.description.trim() || null,
          enabled,
          sortOrder,
        });
        toast({
          title: '그룹 등록 완료',
          description: `${name}(${code}) 그룹이 등록됐습니다.`,
        });
      } else {
        await patchGroup.mutateAsync({
          id: editing.id,
          body: {
            name,
            description: form.description.trim(),
            enabled,
            sortOrder: sortOrder ?? editing.sortOrder,
          },
        });
        toast({
          title: '그룹 수정 완료',
          description: `${name} 그룹이 수정됐습니다.`,
        });
      }
      setFormOpen(false);
    } catch (e) {
      setFormError(errorMessage(e, '저장에 실패했습니다.'));
    }
  };

  const removeGroup = async (row: GroupResponse) => {
    const blockers: string[] = [];
    if (row.memberCount > 0) blockers.push(`소속 사용자 ${row.memberCount}명`);
    if (row.assetCount > 0)
      blockers.push(`자산 ${row.assetCount}건(휴지통 포함)`);
    if (row.childCount > 0) blockers.push(`하위 코드 ${row.childCount}개`);
    if (blockers.length > 0) {
      await alertAction(
        `사용 중인 그룹은 삭제할 수 없습니다.\n${blockers.join(', ')}이(가) 남아 있습니다. 먼저 소속·자산을 옮기거나, 그룹을 미사용으로 바꿔 신규 소속과 업로드를 막으세요.`,
      );
      return;
    }
    const ok = await confirmAction(
      `그룹을 삭제하시겠습니까?\n${row.name}(${row.code}) 그룹과 자산 저장소 그룹, 그룹 권한 ${row.permissionCount}건이 함께 삭제되며 되돌릴 수 없습니다.`,
    );
    if (!ok) return;
    try {
      await deleteGroup.mutateAsync(row.id);
      toast({
        title: '그룹 삭제 완료',
        description: `${row.name} 그룹이 삭제됐습니다.`,
      });
    } catch (e) {
      toast({
        title: '그룹 삭제 실패',
        description: errorMessage(e, '삭제에 실패했습니다.'),
        variant: 'destructive',
      });
    }
  };

  const columns = useMemo<SystemColumnDef<GroupResponse>[]>(
    () => [
      {
        id: 'no',
        header: 'No',
        size: 60,
        enableSorting: false,
        cell: (ctx) => (
          <TableCellText
            value={descendingListNo(total, page, pageSize, ctx.row.index)}
          />
        ),
      },
      {
        id: 'code',
        accessorKey: 'code',
        header: '그룹 코드',
        size: 150,
        cell: (ctx) => (
          <span className="font-mono text-[13px] font-medium text-slate-800">
            {ctx.row.original.code}
          </span>
        ),
      },
      {
        id: 'name',
        accessorKey: 'name',
        header: '그룹명',
        size: 220,
        cell: (ctx) => (
          <span className="block min-w-0">
            <span
              className="block truncate font-medium text-slate-900"
              title={ctx.row.original.name}
            >
              {ctx.row.original.name}
            </span>
            {ctx.row.original.description ? (
              <span
                className="block truncate text-xs text-slate-500"
                title={ctx.row.original.description}
              >
                {ctx.row.original.description}
              </span>
            ) : null}
          </span>
        ),
      },
      {
        id: 'enabled',
        accessorKey: 'enabled',
        header: '사용 여부',
        size: 110,
        enableSorting: false,
        meta: { align: 'center' as const },
        cell: (ctx) => <EnabledBadge enabled={ctx.row.original.enabled} />,
      },
      {
        id: 'sortOrder',
        accessorKey: 'sortOrder',
        header: '정렬',
        size: 80,
        meta: { align: 'center' as const },
        cell: (ctx) => <TableCellText value={ctx.row.original.sortOrder} />,
      },
      {
        id: 'memberCount',
        accessorKey: 'memberCount',
        header: '소속 사용자',
        size: 130,
        meta: { align: 'center' as const },
        cell: (ctx) => {
          const row = ctx.row.original;
          return (
            <button
              type="button"
              className="font-medium text-foreground underline decoration-foreground/40 underline-offset-2 hover:text-foreground"
              onClick={() => setMembersGroup(row)}
              aria-label={`${row.name} 소속 사용자 보기`}
            >
              {row.memberCount}명
            </button>
          );
        },
      },
      {
        id: 'assetCount',
        accessorKey: 'assetCount',
        header: '자산',
        size: 90,
        meta: { align: 'center' as const },
        cell: (ctx) => (
          <TableCellText value={`${ctx.row.original.assetCount}건`} />
        ),
      },
      {
        id: 'permissionCount',
        accessorKey: 'permissionCount',
        header: '그룹 권한',
        size: 110,
        enableSorting: false,
        meta: { align: 'center' as const },
        cell: (ctx) => {
          const row = ctx.row.original;
          return (
            <button
              type="button"
              className="font-medium text-foreground underline decoration-foreground/40 underline-offset-2 hover:text-foreground"
              onClick={() => setPermissionsGroup(row)}
              aria-label={`${row.name} 그룹 권한 ${canUpdate && canRbacUpdate ? '설정' : '보기'}`}
            >
              {row.permissionCount}건
            </button>
          );
        },
      },
      {
        id: 'createdAt',
        accessorKey: 'createdAt',
        header: '등록 시각',
        size: 160,
        meta: { align: 'center' as const },
        cell: (ctx) => (
          <span className="whitespace-nowrap text-slate-600">
            {formatDateTimeDisplay(ctx.row.original.createdAt)}
          </span>
        ),
      },
      {
        id: 'updatedAt',
        accessorKey: 'updatedAt',
        header: '수정 시각',
        size: 160,
        meta: { align: 'center' as const },
        cell: (ctx) => (
          <span className="whitespace-nowrap text-slate-600">
            {formatDateTimeDisplay(ctx.row.original.updatedAt)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: '관리',
        size: 170,
        enableSorting: false,
        meta: { align: 'center' as const },
        cell: (ctx) => {
          const row = ctx.row.original;
          if (!canUpdate && !canDelete) return <TableCellText value="—" />;
          return (
            <span className="inline-flex items-center justify-center gap-1.5">
              {canUpdate ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-lg"
                  onClick={() => openEdit(row)}
                >
                  <IconPencil className="mr-1 h-3.5 w-3.5" />
                  수정
                </Button>
              ) : null}
              {canDelete ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-lg text-red-700 hover:bg-muted hover:text-red-800"
                  disabled={deleteGroup.isPending}
                  onClick={() => void removeGroup(row)}
                >
                  <IconTrash className="mr-1 h-3.5 w-3.5" />
                  삭제
                </Button>
              ) : null}
            </span>
          );
        },
      },
    ],
    // openEdit/removeGroup은 렌더마다 새로 만들어지지만 최신 권한·상태를 참조해야 한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [total, page, pageSize, canUpdate, canDelete, canRbacUpdate, deleteGroup.isPending],
  );

  return (
    <div className="flex w-full flex-col gap-4">
      <SystemFilterPanel className="shrink-0" onEnterSearch={onSearch}>
        <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-3 lg:grid-cols-6">
          <TextField
            label="검색어(코드·그룹명·설명)"
            value={draft.searchText}
            onChange={(v) => setDraft((prev) => ({ ...prev, searchText: v }))}
            placeholder="예: SALES, 영업"
          />
          <SelectField
            label="사용 여부"
            value={draft.enabled}
            onChange={(v) => setDraft((prev) => ({ ...prev, enabled: v }))}
            options={[
              { value: '', label: '(전체)' },
              { value: 'true', label: '사용' },
              { value: 'false', label: '미사용' },
            ]}
          />
          <PageSizeSearchRow
            variant="system"
            onReset={onReset}
            inline
            className="md:col-span-1 lg:col-span-2 lg:col-start-5 lg:justify-self-end"
          />
        </div>
      </SystemFilterPanel>

      <div className="flex flex-col gap-3">
        <SystemGridToolbar
          className="mb-0 shrink-0"
          pageSize={pageSize}
          onPageSizeChange={(next) => {
            setPage(0);
            setPageSize(clampPageSize(next));
          }}
          page={page}
          totalPages={totalPages}
          total={total}
          rowCount={rows.length}
          rightSlot={
            canCreate ? (
              <Button
                type="button"
                size="sm"
                className="rounded-lg"
                onClick={openCreate}
              >
                <IconPlus className="mr-1 h-4 w-4" />
                그룹 등록
              </Button>
            ) : null
          }
        />
        <SystemDataTable
          data={rows}
          columns={columns}
          getRowId={(row) => String(row.id)}
          loading={isLoading}
          error={error ? '그룹 목록을 불러오지 못했습니다.' : null}
          onRetry={() => void refetch()}
          emptyLabel="조건에 맞는 그룹이 없습니다."
          emptyDescription="검색 조건을 바꾸거나 새 그룹을 등록해 보세요."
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
                <Button type="button" size="sm" onClick={openCreate}>
                  그룹 등록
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
        <p className="text-xs text-slate-500">
          자산 수는 휴지통 포함입니다. 소속 사용자나 자산이 있는 그룹은 삭제할
          수 없으며, 미사용으로 바꾸면 신규 소속·업로드와 그룹 권한 적용이
          막힙니다. 소속 사용자 수를 누르면 구성원을 추가·제거할 수 있고, 그룹
          권한 건수를 누르면 소속 사용자에게 더해지는 추가 권한을 설정할 수
          있습니다. 그룹 코드는 자산 저장 경로와 연결되어 등록 후 변경할 수
          없습니다.
        </p>
      </div>

      <PaginationNumberBar
        className="shrink-0"
        page={page}
        totalPages={totalPages}
        total={total}
        onPageChange={setPage}
      />

      <ModalShell
        open={formOpen}
        onClose={() => setFormOpen(false)}
        innerClassName="w-full max-w-[min(92vw,34rem)]"
      >
        <AdminScrollableModalCard
          title={editing == null ? '그룹 등록' : `그룹 수정 — ${editing.name}`}
          onClose={() => setFormOpen(false)}
          footer={
            <>
              <Button
                type="button"
                variant="outline"
                className="rounded-lg"
                onClick={() => setFormOpen(false)}
                disabled={saving}
              >
                <IconX className="mr-1 h-4 w-4" />
                취소
              </Button>
              <Button
                type="button"
                className="rounded-lg"
                onClick={() => void submitForm()}
                disabled={saving}
              >
                <IconSave className="mr-1 h-4 w-4" />
                {saving ? '저장 중…' : '저장'}
              </Button>
            </>
          }
        >
          <div
            className="flex flex-col gap-3"
            onKeyDown={(e) => {
              if (
                e.key === 'Enter' &&
                !(e.target instanceof HTMLTextAreaElement)
              ) {
                e.preventDefault();
                void submitForm();
              }
            }}
          >
            <TextField
              label="그룹 코드"
              value={form.code}
              required
              disabled={editing != null}
              placeholder="대문자 영문·언더스코어 (예: SALES_TEAM)"
              onChange={(v) =>
                setForm((prev) => ({ ...prev, code: v.toUpperCase() }))
              }
            />
            <p className="-mt-1 text-xs text-slate-500">
              {editing == null
                ? '자산 저장 경로에도 쓰이는 코드입니다. 등록 후에는 변경할 수 없습니다.'
                : '자산 저장 경로와 연결되어 있어 변경할 수 없습니다.'}
            </p>
            <TextField
              label="그룹명"
              value={form.name}
              required
              placeholder="예: 영업본부"
              onChange={(v) => setForm((prev) => ({ ...prev, name: v }))}
            />
            <label className="flex flex-col gap-0.5 text-xs">
              <span className="font-medium text-slate-600">설명</span>
              <textarea
                className={`${FILTER_CONTROL_CLASS} h-auto min-h-20 py-2`}
                value={form.description}
                maxLength={500}
                placeholder="그룹 용도를 적어 두면 관리자가 구분하기 쉽습니다."
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, description: e.target.value }))
                }
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <SelectField
                label="사용 여부"
                value={form.enabled}
                onChange={(v) => setForm((prev) => ({ ...prev, enabled: v }))}
                options={[
                  { value: 'true', label: '사용' },
                  { value: 'false', label: '미사용' },
                ]}
              />
              <TextField
                label="정렬 순서"
                value={form.sortOrder}
                placeholder={editing == null ? '비우면 맨 뒤' : '0 이상 정수'}
                onChange={(v) =>
                  setForm((prev) => ({
                    ...prev,
                    sortOrder: v.replace(/[^0-9]/g, ''),
                  }))
                }
              />
            </div>
            {editing ? (
              <p className="text-xs text-slate-500">
                소속 사용자 {editing.memberCount}명(기본 그룹{' '}
                {editing.defaultMemberCount}명) · 자산 {editing.assetCount}건 ·
                그룹 권한 {editing.permissionCount}건
              </p>
            ) : null}
            {formError ? (
              <p
                role="alert"
                className="rounded-lg bg-muted px-3 py-2 text-sm text-red-800"
              >
                {formError}
              </p>
            ) : null}
          </div>
        </AdminScrollableModalCard>
      </ModalShell>

      <GroupMembersModal
        group={membersGroup}
        canReadUsers={canReadUsers}
        canUpdate={canUpdate}
        canManagePrivileged={canRbacUpdate}
        onClose={() => setMembersGroup(null)}
      />

      <GroupPermissionsModal
        group={permissionsGroup}
        canEdit={canUpdate && canRbacUpdate}
        onClose={() => setPermissionsGroup(null)}
      />
    </div>
  );
}
