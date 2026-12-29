'use client';

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { BannerUpsertModal } from '@/features/site/banners/components/BannerUpsertModal';
import { useBanners } from '@/features/site/banners/hooks/useBanners';
import type { BannerWriteRequest } from '@/features/site/banners/types';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import {
  FILTER_CONTROL_CLASS,
  TextField,
} from '@/shared/components/FilterControls';
import {
  PageSizeSearchRow,
  PaginationNumberBar,
  SystemGridToolbar,
} from '@/shared/components/ListPaging';
import { SystemDataTable } from '@/shared/components/SystemDataTable';
import { SystemFilterPanel } from '@/shared/components/SystemFilterPanel';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconPlus } from '@/shared/components/ui-icons';
import { confirmAction } from '@/shared/lib/confirm-action';
import { GRID_ROW_LINK_BUTTON_CLASS } from '@/shared/lib/grid-row-link-class';
import { normalizeApiResponse } from '@/shared/lib/normalize-api-response';
import { codeLabel } from '@/shared/lib/status-labels';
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

function toBannerGridText(fieldKey: string, value: unknown): string {
  if (fieldKey === 'active') {
    return value === true || value === 'true' ? '사용' : '미사용';
  }
  if (fieldKey === 'targetWindow' && typeof value === 'string') {
    return codeLabel(value);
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

const bannerColumnSizeByKey: Readonly<Record<string, number>> = {
  title: 260,
  placementCode: 160,
  imageUrl: 220,
  linkUrl: 220,
  targetWindow: 140,
  sortOrder: 110,
  active: 95,
};

/** 목록/검색에는 긴 HTML, 링크 URL, 이미지 URL을 두지 않음 */
const BANNER_GRID_EXCLUDED_KEYS = new Set(['bodyHtml', 'imageUrl', 'linkUrl']);
const BANNER_FILTER_EXCLUDED_KEYS = new Set([
  'bodyHtml',
  'imageUrl',
  'linkUrl',
]);

const bannerCenteredColumnKeys = new Set([
  'active',
  'sortOrder',
  'targetWindow',
]);

function renderBannerFilterField(
  field: CrudField,
  value: string,
  onChange: (value: string) => void,
) {
  if (field.type === 'select') {
    return (
      <label key={field.key} className="space-y-1">
        <span className="mb-1 block text-xs font-semibold text-slate-600">
          {field.label}
        </span>
        <Select
          className={FILTER_CONTROL_CLASS}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">전체</option>
          {(field.options ?? []).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </label>
    );
  }
  if (field.type === 'checkbox') {
    return (
      <label key={field.key} className="space-y-1">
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

function parseOptionalInt(raw: string): number | null {
  const t = raw.trim();
  if (t.length === 0) {
    return null;
  }
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function isValidBannerTargetWindow(v: string): boolean {
  return v === 'SELF' || v === 'BLANK';
}

function buildBannerWriteRequest(
  form: Record<string, string>,
): BannerWriteRequest {
  return {
    title: (form.title ?? '').trim(),
    placementCode: (form.placementCode ?? '').trim(),
    targetWindow: (form.targetWindow ?? 'SELF').trim(),
    active: form.active === 'true',
    imageUrl: hasInputValue(form.imageUrl ?? '')
      ? (form.imageUrl ?? '').trim()
      : null,
    bodyHtml: hasInputValue(form.bodyHtml ?? '')
      ? (form.bodyHtml ?? '').trim()
      : null,
    linkUrl: hasInputValue(form.linkUrl ?? '')
      ? (form.linkUrl ?? '').trim()
      : null,
    sortOrder: parseOptionalInt(form.sortOrder ?? ''),
  };
}

function BannerDataTableFieldCell(
  props: Readonly<{
    fieldKey: string;
    isFirst: boolean;
    row: Row;
    onOpenRow: (row: Row) => void;
    canUpdate: boolean;
  }>,
): ReactNode {
  const text = toBannerGridText(props.fieldKey, props.row[props.fieldKey]);
  if (!props.isFirst || !props.canUpdate) {
    return text;
  }
  return (
    <button
      type="button"
      className={GRID_ROW_LINK_BUTTON_CLASS}
      onClick={() => props.onOpenRow(props.row)}
    >
      {text}
    </button>
  );
}

function createBannerDataFieldColumn(
  field: CrudField,
  fieldIndex: number,
  onOpenRow: (row: Row) => void,
  canUpdate: boolean,
  size: number,
  meta: SystemColumnDef<Row, unknown>['meta'],
): SystemColumnDef<Row, unknown> {
  return {
    id: field.key,
    header: field.label,
    size,
    meta,
    accessorFn: (r) => r[field.key],
    cell: (info) => (
      <BannerDataTableFieldCell
        fieldKey={field.key}
        isFirst={fieldIndex === 0}
        row={info.row.original}
        onOpenRow={onOpenRow}
        canUpdate={canUpdate}
      />
    ),
  };
}

export function BannersManagementPage() {
  const { session: rbacSession } = useRbacSession();
  const canCreate = canPermission(rbacSession, 'SITE_BANNER', 'CREATE');
  const canUpdate = canPermission(rbacSession, 'SITE_BANNER', 'UPDATE');
  const canDelete = canPermission(rbacSession, 'SITE_BANNER', 'DELETE');
  const { fields, api } = useBanners();
  const { push: toast } = useToast();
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
        setListError('배너 목록을 불러오지 못했습니다.');
        toast({
          title: '배너 목록 조회 실패',
          description: res.message ?? '요청 실패',
          variant: 'destructive',
        });
        return;
      }
      setListError(null);
      setRows(res.data);
    } catch (e) {
      setListError('배너 목록을 불러오지 못했습니다.');
      toast({
        title: '배너 목록 조회 실패',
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
    const title = (form.title ?? '').trim();
    const placementCode = (form.placementCode ?? '').trim();
    const targetWindow = (form.targetWindow ?? '').trim();
    if (
      !hasInputValue(title) ||
      !hasInputValue(placementCode) ||
      !isValidBannerTargetWindow(targetWindow)
    ) {
      toast({
        title: '배너 저장 실패',
        description:
          '제목, 노출 슬롯 코드, 링크 열기 방식(현재 창/새 창)은 필수입니다.',
        variant: 'destructive',
      });
      return;
    }
    const ok = await confirmAction('배너 데이터를 저장하시겠습니까?');
    if (!ok) return;
    const payload = buildBannerWriteRequest(form);
    const res =
      editingId == null
        ? normalizeApiResponse<boolean>(await api.create(payload))
        : normalizeApiResponse<boolean>(await api.update(editingId, payload));
    if (!res.success) {
      toast({
        title: '배너 저장 실패',
        description: res.message ?? '요청 실패',
        variant: 'destructive',
      });
      return;
    }
    toast({ title: '배너 저장 완료', variant: 'success' });
    setFormModalOpen(false);
    reset();
    await load();
  };

  const remove = async (id: string) => {
    if (!canDelete) return;
    const ok = await confirmAction(
      `배너 데이터를 삭제하시겠습니까?\n대상 ID: ${id}`,
    );
    if (!ok) return;
    const res = normalizeApiResponse<boolean>(await api.remove(id));
    if (!res.success) {
      toast({
        title: '배너 삭제 실패',
        description: res.message ?? '요청 실패',
        variant: 'destructive',
      });
      return;
    }
    toast({ title: '배너 삭제 완료', variant: 'success' });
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
  const filterFields = useMemo(
    () => fields.filter((field) => !BANNER_FILTER_EXCLUDED_KEYS.has(field.key)),
    [fields],
  );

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

  const gridFields = useMemo(
    () => fields.filter((field) => !BANNER_GRID_EXCLUDED_KEYS.has(field.key)),
    [fields],
  );

  const columns = useMemo<SystemColumnDef<Row, unknown>[]>(
    () => [
      {
        id: 'no',
        header: 'No',
        size: 72,
        cell: ({ row }) => total - (safePage * pageSize + row.index),
        meta: { align: 'center' },
      }, // NOSONAR
      ...gridFields.map<SystemColumnDef<Row, unknown>>((field, fieldIndex) =>
        createBannerDataFieldColumn(
          field,
          fieldIndex,
          openEditModal,
          canUpdate,
          bannerColumnSizeByKey[field.key] ?? 160,
          bannerCenteredColumnKeys.has(field.key)
            ? { align: 'center' as const }
            : undefined,
        ),
      ),
    ],
    [canUpdate, gridFields, openEditModal, pageSize, safePage, total],
  );

  const canSubmitCurrent = editingId == null ? canCreate : canUpdate;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <SystemFilterPanel onEnterSearch={() => setFilters(filterDraft)}>
          <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-6">
            {filterFields.map((field) =>
              renderBannerFilterField(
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
                const resetFilters = filterFields.reduce<
                  Record<string, string>
                >((acc, field) => {
                  acc[field.key] = '';
                  return acc;
                }, {});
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
            rowCount={pageRows.length}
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
            emptyLabel="배너 데이터가 없습니다."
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
                  배너 등록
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
      <BannerUpsertModal
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        editingId={editingId}
        form={form}
        setForm={setForm}
        loading={loading}
        onReset={reset}
        onSubmit={canSubmitCurrent ? () => void submit() : () => {}}
        onRemove={
          canDelete && editingId != null ? () => void remove(editingId) : null
        }
      />
    </div>
  );
}
