'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { useTags } from '@/features/site/tags/hooks/useTags';
import type { TagWriteRequest } from '@/features/site/tags/types';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import { AdminScrollableModalCard } from '@/shared/components/AdminScrollableModalCard';
import {
  FILTER_CONTROL_CLASS,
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
import { useToast } from '@/shared/components/toast/ToastProvider';
import {
  IconPlus,
  IconRotateCcw,
  IconSave,
  IconTrash,
  IconX,
} from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';
import { GRID_ROW_LINK_BUTTON_CLASS } from '@/shared/lib/grid-row-link-class';
import { normalizeApiResponse } from '@/shared/lib/normalize-api-response';
import { type SystemColumnDef } from '@/shared/lib/system-table';
import type { CrudField } from '@/shared/types/crud-field';

import { Button, Select } from '@sunset/ui';
import type { SortingState } from '@tanstack/react-table';

type Row = Record<string, unknown>;

function toDisplayText(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint'
  )
    return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return '[unserializable]';
  }
}

function toTagGridText(fieldKey: string, value: unknown): string {
  if (fieldKey === 'active') {
    return value === true || value === 'true' ? '사용' : '미사용';
  }
  if (fieldKey === 'excluded') {
    return value === true || value === 'true' ? '제외' : '미제외';
  }
  return toDisplayText(value);
}

function clearFieldValue(field: CrudField): string {
  if (field.type === 'checkbox') return 'false';
  if (field.type === 'select') return field.options?.[0]?.value ?? '';
  return '';
}

function hasInputValue(v: string): boolean {
  return v.trim().length > 0;
}

const clearButtonClass =
  'z-10 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-400 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/70';

const tagColumnSizeByKey: Readonly<Record<string, number>> = {
  keyword: 280,
  displayLabel: 280,
  active: 110,
  excluded: 110,
};

const tagCenteredColumnKeys = new Set(['active', 'excluded']);

function renderTagFilterField(
  field: CrudField,
  value: string,
  onChange: (value: string) => void,
) {
  if (field.type === 'checkbox') {
    return (
      <label key={field.key} className="block space-y-1">
        <span className="mb-1 block text-xs font-semibold text-slate-600">
          {field.label}
        </span>
        <Select
          className={FILTER_CONTROL_CLASS}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">전체</option>
          <option value="true">사용</option>
          <option value="false">미사용</option>
        </Select>
      </label>
    );
  }

  return (
    <TextField
      key={field.key}
      label={field.label}
      value={value}
      onChange={onChange}
      placeholder={`${field.label} 검색`}
    />
  );
}

export function TagsManagementPage() {
  const { session: rbacSession } = useRbacSession();
  const canCreate = canPermission(rbacSession, 'TAXONOMY', 'CREATE');
  const canUpdate = canPermission(rbacSession, 'TAXONOMY', 'UPDATE');
  const canDelete = canPermission(rbacSession, 'TAXONOMY', 'DELETE');
  const { push: toast } = useToast();
  const { fields, api } = useTags();
  const [rows, setRows] = useState<readonly Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formModalOpen, setFormModalOpen] = useState(false);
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
  const [form, setForm] = useState<Record<string, string>>(
    fields.reduce<Record<string, string>>((acc, field) => {
      acc[field.key] = clearFieldValue(field);
      return acc;
    }, {}),
  );
  const [filterDraft, setFilterDraft] = useState<Record<string, string>>(
    fields.reduce<Record<string, string>>((acc, field) => {
      acc[field.key] = '';
      return acc;
    }, {}),
  );
  const [filters, setFilters] = useState<Record<string, string>>(
    fields.reduce<Record<string, string>>((acc, field) => {
      acc[field.key] = '';
      return acc;
    }, {}),
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = normalizeApiResponse<readonly Row[]>(
        await api.list({ ...filters, ...(serverSort ?? {}) }),
      );
      if (!res.success || res.data == null) {
        setListError('태그 목록을 불러오지 못했습니다.');
        toast({
          title: '태그 목록 조회 실패',
          description: res.message ?? '요청 실패',
          variant: 'destructive',
        });
        return;
      }
      setListError(null);
      setRows(res.data);
    } catch (e) {
      setListError('태그 목록을 불러오지 못했습니다.');
      toast({
        title: '태그 목록 조회 실패',
        description:
          e instanceof Error ? e.message : '네트워크 오류가 발생했습니다.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [api, filters, serverSort, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const reset = () => {
    setEditingId(null);
    setForm(
      fields.reduce<Record<string, string>>((acc, field) => {
        acc[field.key] = clearFieldValue(field);
        return acc;
      }, {}),
    );
  };

  const submit = async () => {
    if (!(editingId == null ? canCreate : canUpdate)) return;
    const keyword = (form.keyword ?? '').trim();
    const displayLabel = (form.displayLabel ?? '').trim();
    if (!hasInputValue(keyword) || !hasInputValue(displayLabel)) {
      toast({
        title: '태그 저장 실패',
        description: '태그 값과 디스플레이값은 필수입니다.',
        variant: 'destructive',
      });
      return;
    }
    const ok = await confirmAction('태그 데이터를 저장하시겠습니까?');
    if (!ok) return;
    const payload: TagWriteRequest = {
      keyword,
      displayLabel,
      active: form.active === 'true',
      excluded: form.excluded === 'true',
    };
    const res =
      editingId == null
        ? normalizeApiResponse<boolean>(await api.create(payload))
        : normalizeApiResponse<boolean>(await api.update(editingId, payload));
    if (!res.success) {
      toast({
        title: '태그 저장 실패',
        description: res.message ?? '요청 실패',
        variant: 'destructive',
      });
      return;
    }
    toast({ title: '태그 저장 완료', variant: 'success' });
    setFormModalOpen(false);
    reset();
    await load();
  };

  const remove = async (id: string) => {
    if (!canDelete) return;
    const ok = await confirmAction(
      `태그 데이터를 삭제하시겠습니까?\n대상 ID: ${id}`,
    );
    if (!ok) return;
    const res = normalizeApiResponse<boolean>(await api.remove(id));
    if (!res.success) {
      toast({
        title: '태그 삭제 실패',
        description: res.message ?? '요청 실패',
        variant: 'destructive',
      });
      return;
    }
    toast({ title: '태그 삭제 완료', variant: 'success' });
    if (editingId === id) {
      setFormModalOpen(false);
      reset();
    }
    await load();
  };

  const openEditModal = useCallback(
    (row: Row) => {
      if (!canUpdate) return;
      const rowId = toDisplayText(row.id);
      setEditingId(rowId);
      setForm(
        fields.reduce<Record<string, string>>((acc, field) => {
          acc[field.key] = toDisplayText(
            row[field.key] ?? clearFieldValue(field),
          );
          return acc;
        }, {}),
      );
      setFormModalOpen(true);
    },
    [canUpdate, fields],
  );

  const updateFilterDraft = useCallback((key: string, value: string) => {
    setFilterDraft((prev) => ({ ...prev, [key]: value }));
  }, []);

  const searchedRows = rows;

  const total = searchedRows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = searchedRows.slice(
    safePage * pageSize,
    safePage * pageSize + pageSize,
  );

  useEffect(() => {
    setPage(0);
  }, [filters, pageSize, sorting]);

  const columns = useMemo<SystemColumnDef<Row, unknown>[]>(
    () => [
      {
        id: 'no',
        header: 'No',
        size: 72,
        cell: ({ row }) => total - (safePage * pageSize + row.index),
        meta: { align: 'center' },
      }, // NOSONAR
      ...fields.map<SystemColumnDef<Row, unknown>>((field, fieldIndex) => ({
        id: field.key,
        header: field.label,
        size: tagColumnSizeByKey[field.key] ?? 160,
        meta: tagCenteredColumnKeys.has(field.key)
          ? { align: 'center' as const }
          : undefined,
        accessorFn: (row) => row[field.key],
        cell: ({ row }) => {
          // NOSONAR
          if (fieldIndex !== 0)
            return toTagGridText(field.key, row.original[field.key]);
          if (!canUpdate)
            return toTagGridText(field.key, row.original[field.key]);
          return (
            <button
              type="button"
              className={GRID_ROW_LINK_BUTTON_CLASS}
              onClick={() => openEditModal(row.original)}
            >
              {' '}
              {/* NOSONAR */}
              {toTagGridText(field.key, row.original[field.key])}
            </button>
          );
        },
      })),
    ],
    [canUpdate, fields, openEditModal, pageSize, safePage, total],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <SystemFilterPanel onEnterSearch={() => setFilters(filterDraft)}>
          <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-6">
            {fields.map((field) =>
              renderTagFilterField(
                field,
                filterDraft[field.key] ?? '',
                (value) => updateFilterDraft(field.key, value),
              ),
            )}
            <PageSizeSearchRow
              variant="system"
              inline
              className="md:col-span-6 md:col-start-1"
              onReset={() => {
                const resetFilters = fields.reduce<Record<string, string>>(
                  (acc, field) => {
                    acc[field.key] = '';
                    return acc;
                  },
                  {},
                );
                setFilterDraft(resetFilters);
                setFilters(resetFilters);
              }}
            />
          </div>
        </SystemFilterPanel>
        <div className="mt-3">
          <SystemGridToolbar
            page={safePage}
            totalPages={totalPages}
            total={total}
            pageSize={pageSize}
            onPageSizeChange={setPageSize}
            rightSlot={
              canCreate ? (
                <Button
                  type="button"
                  onClick={() => {
                    reset();
                    setFormModalOpen(true);
                  }}
                >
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
            emptyLabel="태그 데이터가 없습니다."
            emptyDescription="검색 조건을 바꾸거나 새로 등록해 보세요."
            emptyAction={
              canCreate ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    reset();
                    setFormModalOpen(true);
                  }}
                >
                  태그 등록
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
          title={editingId == null ? '태그 등록' : '태그 수정'}
          onClose={() => setFormModalOpen(false)}
          footer={
            <>
              <Button
                type="button"
                variant="outline"
                onClick={reset}
                disabled={loading}
              >
                <IconRotateCcw className="mr-1" />
                초기화
              </Button>
              {editingId == null || !canDelete ? null : (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => void remove(editingId)}
                  disabled={loading}
                >
                  <IconTrash className="mr-1" />
                  삭제
                </Button>
              )}
              <Button
                type="button"
                onClick={() => void submit()}
                disabled={
                  loading || !(editingId == null ? canCreate : canUpdate)
                }
              >
                <IconSave className="mr-1" />
                저장
              </Button>
            </>
          }
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {fields.map((field) => (
              <label key={field.key}>
                <span className="mb-1 block text-xs font-semibold text-slate-600">
                  {field.label}
                  {field.required ? (
                    <span className="text-red-600" aria-hidden="true">
                      {' '}
                      *
                    </span>
                  ) : null}
                </span>
                {field.type === 'checkbox' ? (
                  <Select
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    value={form[field.key] ?? 'false'}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, [field.key]: e.target.value }))
                    }
                  >
                    <option value="true">사용</option>
                    <option value="false">미사용</option>
                  </Select>
                ) : (
                  <div className="relative isolate">
                    <input
                      className="w-full rounded-md border border-slate-300 px-3 py-2 pr-10 text-sm"
                      value={form[field.key] ?? ''}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, [field.key]: e.target.value }))
                      }
                    />
                    {hasInputValue(form[field.key] ?? '') ? (
                      <button
                        type="button"
                        className="absolute top-1/2 right-1 z-20 -translate-y-1/2"
                        aria-label={`${field.label} 지우기`}
                        onClick={() =>
                          setForm((p) => ({ ...p, [field.key]: '' }))
                        }
                      >
                        <span className={clearButtonClass}>
                          <IconX className="h-3 w-3" />
                        </span>
                      </button>
                    ) : null}
                  </div>
                )}
              </label>
            ))}
          </div>
        </AdminScrollableModalCard>
      </ModalShell>
    </div>
  );
}
