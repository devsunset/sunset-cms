'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';

import {
  ASSET_CATEGORY_CODE_MAX_LENGTH,
  ASSET_CATEGORY_DESCRIPTION_MAX_LENGTH,
  ASSET_CATEGORY_NAME_MAX_LENGTH,
  validateAssetCategoryForm,
} from '@/features/assets/categories/lib/asset-category-validation';
import {
  createAssetCategory,
  deleteAssetCategory,
  fetchAssetCategories,
  updateAssetCategory,
} from '@/features/assets/categories/services/asset-categories';
import type {
  AssetCategoryItem,
  AssetCategoryWriteRequest,
} from '@/features/assets/categories/types';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import { AdminScrollableModalCard } from '@/shared/components/AdminScrollableModalCard';
import { SelectField, TextField } from '@/shared/components/FilterControls';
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
  IconPlus,
  IconRotateCcw,
  IconSave,
  IconTrash,
} from '@/shared/components/ui-icons';
import { confirmAction } from '@/shared/lib/confirm-action';
import { GRID_ROW_LINK_BUTTON_CLASS } from '@/shared/lib/grid-row-link-class';
import { normalizeApiResponse } from '@/shared/lib/normalize-api-response';
import { type SystemColumnDef } from '@/shared/lib/system-table';

import { Button, formatDateTimeDisplay } from '@sunset/ui';
import type { SortingState } from '@tanstack/react-table';

type CategoryForm = Readonly<{
  code: string;
  name: string;
  description: string;
  sortOrder: string;
  active: string;
}>;

const EMPTY_FORM: CategoryForm = {
  code: '',
  name: '',
  description: '',
  sortOrder: '0',
  active: 'true',
};

const ACTIVE_FILTER_OPTIONS = [
  { value: '', label: '전체' },
  { value: 'true', label: '사용' },
  { value: 'false', label: '미사용' },
] as const;

/** 수정 모달 초기화 시 되돌릴 원본 폼 값. */
function formFromRow(row: AssetCategoryItem): CategoryForm {
  return {
    code: row.code,
    name: row.name,
    description: row.description ?? '',
    sortOrder: String(row.sortOrder ?? 0),
    active: String(row.active),
  };
}

export default function AssetCategoriesPage() {
  const { session } = useRbacSession();
  // 메뉴 기준(ASSET_CATEGORY:READ)만으로 연다. 자산 목록 권한으로는 열리지 않는다.
  const canRead = canPermission(session, 'ASSET_CATEGORY', 'READ');
  const canCreate = canPermission(session, 'ASSET_CATEGORY', 'CREATE');
  const canUpdate = canPermission(session, 'ASSET_CATEGORY', 'UPDATE');
  const canDelete = canPermission(session, 'ASSET_CATEGORY', 'DELETE');
  const { push: toast } = useToast();

  const [rows, setRows] = useState<readonly AssetCategoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [sorting, setSorting] = useState<SortingState>([]);
  // 정렬은 현재 페이지가 아니라 전체 데이터를 기준으로 서버에서 수행한다.
  const serverSort = useMemo(() => {
    const first = sorting[0];
    return first == null
      ? null
      : { sortBy: first.id, sortDir: first.desc ? 'desc' : 'asc' };
  }, [sorting]);
  const [filterDraft, setFilterDraft] = useState({ q: '', active: '' });
  const [filters, setFilters] = useState({ q: '', active: '' });
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editing, setEditing] = useState<AssetCategoryItem | null>(null);
  const [form, setForm] = useState<CategoryForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = normalizeApiResponse<readonly AssetCategoryItem[]>(
        await fetchAssetCategories({ ...filters, ...(serverSort ?? {}) }),
      );
      if (!res.success || res.data == null) {
        setListError('자산 분류 목록을 불러오지 못했습니다.');
        toast({
          title: '자산 분류 목록 조회 실패',
          description: res.message ?? '요청 실패',
          variant: 'destructive',
        });
        return;
      }
      setListError(null);
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch {
      setListError('자산 분류 목록을 불러오지 못했습니다.');
      toast({
        title: '자산 분류 목록 조회 실패',
        description: '네트워크 오류가 발생했습니다.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [filters, serverSort, toast]);

  useEffect(() => {
    // 권한 확인 전/권한 없음 상태에서는 분류 목록을 조회하지 않는다.
    if (!canRead) return;
    void load();
  }, [load, canRead]);

  useEffect(() => {
    setPage(0);
  }, [filters, pageSize, sorting]);

  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = rows.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const openCreateModal = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormModalOpen(true);
  };

  const openEditModal = useCallback(
    (row: AssetCategoryItem) => {
      if (!canUpdate) return;
      setEditing(row);
      setForm(formFromRow(row));
      setFormModalOpen(true);
    },
    [canUpdate],
  );

  const submit = async () => {
    const validation = validateAssetCategoryForm(form);
    if (!validation.ok) {
      toast({
        title: '자산 분류 저장 실패',
        description: validation.message,
        variant: 'destructive',
      });
      return;
    }
    const ok = await confirmAction('자산 분류를 저장하시겠습니까?');
    if (!ok) return;
    const payload: AssetCategoryWriteRequest = {
      ...validation.value,
      active: form.active === 'true',
    };
    setSaving(true);
    try {
      const res = normalizeApiResponse<boolean>(
        editing == null
          ? await createAssetCategory(payload)
          : await updateAssetCategory(editing.id, payload),
      );
      if (!res.success) {
        toast({
          title: '자산 분류 저장 실패',
          description: res.message ?? '요청 실패',
          variant: 'destructive',
        });
        return;
      }
      toast({ title: '자산 분류 저장 완료', variant: 'success' });
      setFormModalOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
      await load();
    } catch {
      toast({
        title: '자산 분류 저장 실패',
        description: '네트워크 오류가 발생했습니다.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (editing == null || !canDelete) return;
    const ok = await confirmAction(
      `자산 분류 '${editing.name}'을(를) 삭제하시겠습니까?`,
    );
    if (!ok) return;
    setSaving(true);
    try {
      const res = normalizeApiResponse<boolean>(
        await deleteAssetCategory(editing.id),
      );
      if (!res.success) {
        toast({
          title: '자산 분류 삭제 실패',
          description: res.message ?? '요청 실패',
          variant: 'destructive',
        });
        return;
      }
      toast({ title: '자산 분류 삭제 완료', variant: 'success' });
      setFormModalOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
      await load();
    } catch {
      toast({
        title: '자산 분류 삭제 실패',
        description: '네트워크 오류가 발생했습니다.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const columns = useMemo<SystemColumnDef<AssetCategoryItem, unknown>[]>(
    () => [
      {
        id: 'no',
        header: 'No',
        size: 72,
        enableSorting: false,
        cell: ({ row }) => total - (safePage * pageSize + row.index),
        meta: { align: 'center' },
      },
      {
        id: 'name',
        header: '분류명',
        size: 220,
        accessorFn: (row) => row.name,
        cell: ({ row }) =>
          canUpdate ? (
            <button
              type="button"
              className={GRID_ROW_LINK_BUTTON_CLASS}
              onClick={() => openEditModal(row.original)}
            >
              {row.original.name}
            </button>
          ) : (
            row.original.name
          ),
      },
      {
        id: 'code',
        header: '분류 코드',
        size: 160,
        accessorFn: (row) => row.code,
      },
      {
        id: 'description',
        header: '설명',
        size: 300,
        enableSorting: false,
        accessorFn: (row) => row.description ?? '',
        cell: ({ row }) => row.original.description ?? '—',
      },
      {
        id: 'sortOrder',
        header: '정렬순서',
        size: 110,
        accessorFn: (row) => row.sortOrder ?? 0,
        meta: { align: 'center' },
      },
      {
        id: 'assetCount',
        header: '연결 자산',
        size: 130,
        accessorFn: (row) => row.assetCount,
        meta: { align: 'center' },
        cell: ({ row }) => (
          <Link
            href={`/admin/assets/list?categoryId=${row.original.id}`}
            className="text-blue-700 hover:underline"
            title="이 분류의 자산 목록 보기"
          >
            {row.original.assetCount}건
          </Link>
        ),
      },
      {
        id: 'active',
        header: '사용 여부',
        size: 110,
        accessorFn: (row) => row.active,
        meta: { align: 'center' },
        cell: ({ row }) => (row.original.active ? '사용' : '미사용'),
      },
      {
        id: 'updatedAt',
        header: '수정일시',
        size: 170,
        accessorFn: (row) => row.updatedAt ?? '',
        cell: ({ row }) =>
          row.original.updatedAt == null
            ? '—'
            : formatDateTimeDisplay(row.original.updatedAt),
      },
    ],
    [canUpdate, openEditModal, pageSize, safePage, total],
  );

  if (!canRead) {
    return (
      <div className="rounded-xl border bg-white p-6 text-sm text-slate-600">
        조회 권한이 없습니다.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <SystemFilterPanel onEnterSearch={() => setFilters(filterDraft)}>
          <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-6">
            <TextField
              label="검색"
              value={filterDraft.q}
              onChange={(value) => setFilterDraft((prev) => ({ ...prev, q: value }))}
              placeholder="분류 코드·분류명·설명 검색"
            />
            <SelectField
              label="사용 여부"
              value={filterDraft.active}
              onChange={(value) =>
                setFilterDraft((prev) => ({ ...prev, active: value }))
              }
              options={ACTIVE_FILTER_OPTIONS}
            />
            <PageSizeSearchRow
              variant="system"
              inline
              className="md:col-span-6 md:col-start-1"
              onReset={() => {
                setFilterDraft({ q: '', active: '' });
                setFilters({ q: '', active: '' });
              }}
            />
          </div>
        </SystemFilterPanel>
        <div className="mt-3">
          <SystemGridToolbar
            page={safePage}
            totalPages={totalPages}
            total={total}
            rowCount={pageRows.length}
            pageSize={pageSize}
            onPageSizeChange={setPageSize}
            rightSlot={
              canCreate ? (
                <Button type="button" onClick={openCreateModal}>
                  <IconPlus className="mr-1" />
                  등록
                </Button>
              ) : null
            }
          />
          <SystemDataTable
            data={pageRows}
            columns={columns}
            sorting={sorting}
            onSortingChange={setSorting}
            manualSorting
            loading={loading}
            error={listError}
            onRetry={() => void load()}
            emptyLabel="자산 분류가 없습니다."
            emptyDescription="검색 조건을 바꾸거나 새 분류를 등록해 보세요."
            emptyAction={
              canCreate ? (
                <Button type="button" size="sm" onClick={openCreateModal}>
                  자산 분류 등록
                </Button>
              ) : null
            }
          />
          <PaginationNumberBar
            page={safePage}
            totalPages={totalPages}
            total={total}
            onPageChange={setPage}
          />
        </div>
      </div>

      <ModalShell
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        innerClassName="w-[min(100vw-2rem,52rem)] max-w-[calc(100vw-2rem)]"
      >
        <AdminScrollableModalCard
          title={editing == null ? '자산 분류 등록' : '자산 분류 수정'}
          onClose={() => setFormModalOpen(false)}
          footer={
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setForm(editing == null ? EMPTY_FORM : formFromRow(editing))
                }
                disabled={saving}
              >
                <IconRotateCcw className="mr-1" />
                초기화
              </Button>
              {editing == null || !canDelete ? null : (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => void remove()}
                  disabled={saving || editing.assetCount > 0}
                  title={
                    editing.assetCount > 0
                      ? `연결된 자산이 ${editing.assetCount}건 있어 삭제할 수 없습니다.`
                      : undefined
                  }
                >
                  <IconTrash className="mr-1" />
                  삭제
                </Button>
              )}
              <Button
                type="button"
                onClick={() => void submit()}
                disabled={saving || (editing == null ? !canCreate : !canUpdate)}
              >
                <IconSave className="mr-1" />
                저장
              </Button>
            </>
          }
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <TextField
              label="분류 코드"
              required
              maxLength={ASSET_CATEGORY_CODE_MAX_LENGTH}
              value={form.code}
              onChange={(value) =>
                setForm((prev) => ({ ...prev, code: value }))
              }
              placeholder="예: PRODUCT_IMAGE (영문/숫자/밑줄)"
            />
            <TextField
              label="분류명"
              required
              maxLength={ASSET_CATEGORY_NAME_MAX_LENGTH}
              value={form.name}
              onChange={(value) =>
                setForm((prev) => ({ ...prev, name: value }))
              }
              placeholder="예: 제품 이미지"
            />
            <TextField
              label="설명"
              maxLength={ASSET_CATEGORY_DESCRIPTION_MAX_LENGTH}
              value={form.description}
              onChange={(value) =>
                setForm((prev) => ({ ...prev, description: value }))
              }
              placeholder="분류 용도 설명"
            />
            <TextField
              label="정렬순서"
              value={form.sortOrder}
              onChange={(value) =>
                setForm((prev) => ({ ...prev, sortOrder: value }))
              }
              placeholder="0~9999, 작을수록 먼저 표시"
            />
            <SelectField
              label="사용 여부"
              value={form.active}
              onChange={(value) =>
                setForm((prev) => ({ ...prev, active: value }))
              }
              options={[
                { value: 'true', label: '사용' },
                { value: 'false', label: '미사용 (신규 지정 불가)' },
              ]}
            />
            {editing == null ? null : (
              <p className="self-end text-xs text-slate-500">
                연결 자산 {editing.assetCount}건
                {editing.assetCount > 0
                  ? ' — 연결 자산이 있어 이 분류는 삭제할 수 없습니다.'
                  : ''}
              </p>
            )}
          </div>
        </AdminScrollableModalCard>
      </ModalShell>
    </div>
  );
}
