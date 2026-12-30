'use client';

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { PopupUpsertModal } from '@/features/site/popups/components/PopupUpsertModal';
import { usePopups } from '@/features/site/popups/hooks/usePopups';
import type { PopupWriteRequest } from '@/features/site/popups/types';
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
import { IconPlus } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';
import { GRID_ROW_LINK_BUTTON_CLASS } from '@/shared/lib/grid-row-link-class';
import { normalizeApiResponse } from '@/shared/lib/normalize-api-response';
import { codeLabel, hasCodeLabel } from '@/shared/lib/status-labels';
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

function toPopupGridText(fieldKey: string, value: unknown): string {
  if (fieldKey === 'active') {
    return value === true || value === 'true' ? '사용' : '미사용';
  }
  const text = toDisplayText(value);
  // GENERAL/NONE 등 코드 원문 노출 방지
  return hasCodeLabel(text) ? codeLabel(text) : text;
}

function clearFieldValue(field: CrudField): string {
  if (field.type === 'checkbox') return 'false';
  if (field.type === 'select') return field.options?.[0]?.value ?? '';
  return '';
}

function hasInputValue(v: string): boolean {
  return v.trim().length > 0;
}

const popupColumnSizeByKey: Readonly<Record<string, number>> = {
  title: 260,
  channel: 130,
  targetPath: 220,
  contentType: 130,
  imageUrl: 210,
  linkUrl: 210,
  dismissPolicy: 150,
  dismissDays: 110,
  priority: 110,
  active: 95,
};

/** 목록 그리드에는 긴 HTML 본문을 노출하지 않음 */
const POPUP_GRID_EXCLUDED_KEYS = new Set(['bodyHtml', 'imageUrl', 'linkUrl']);
const POPUP_FILTER_EXCLUDED_KEYS = new Set(['bodyHtml', 'imageUrl', 'linkUrl']);

const popupCenteredColumnKeys = new Set(['active', 'dismissDays', 'priority']);

function parsePopupDismissPolicy(
  raw: string,
): PopupWriteRequest['dismissPolicy'] {
  switch (raw) {
    case 'NONE':
    case 'ONE_DAY':
    case 'DAYS':
    case 'UNTIL_END':
      return raw;
    default:
      return 'NONE';
  }
}

function parseOptionalIntString(raw: string): number | null {
  const t = raw.trim();
  if (t.length === 0) {
    return null;
  }
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function buildPopupWriteRequest(
  form: Record<string, string>,
): PopupWriteRequest {
  return {
    title: (form.title ?? '').trim(),
    channel: (form.channel ?? '').trim(),
    contentType: (form.contentType ?? '').trim(),
    dismissPolicy: parsePopupDismissPolicy(form.dismissPolicy ?? 'NONE'),
    active: form.active === 'true',
    targetPath: hasInputValue(form.targetPath ?? '')
      ? (form.targetPath ?? '').trim()
      : null,
    bodyHtml: hasInputValue(form.bodyHtml ?? '')
      ? (form.bodyHtml ?? '').trim()
      : null,
    imageUrl: hasInputValue(form.imageUrl ?? '')
      ? (form.imageUrl ?? '').trim()
      : null,
    linkUrl: hasInputValue(form.linkUrl ?? '')
      ? (form.linkUrl ?? '').trim()
      : null,
    priority: parseOptionalIntString(form.priority ?? ''),
    dismissDays: parseOptionalIntString(form.dismissDays ?? ''),
  };
}

function PopupDataTableFieldCell(
  props: Readonly<{
    fieldKey: string;
    isFirst: boolean;
    row: Row;
    onOpenRow: (row: Row) => void;
    canUpdate: boolean;
  }>,
): ReactNode {
  const text = toPopupGridText(props.fieldKey, props.row[props.fieldKey]);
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

function createPopupDataFieldColumn(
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
      <PopupDataTableFieldCell
        fieldKey={field.key}
        isFirst={fieldIndex === 0}
        row={info.row.original}
        onOpenRow={onOpenRow}
        canUpdate={canUpdate}
      />
    ),
  };
}

function renderPopupFilterField(
  field: CrudField,
  value: string,
  onChange: (value: string) => void,
) {
  if (field.type === 'select') {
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

export function PopupsManagementPage() {
  const { session: rbacSession } = useRbacSession();
  const canCreate = canPermission(rbacSession, 'SITE_POPUP', 'CREATE');
  const canUpdate = canPermission(rbacSession, 'SITE_POPUP', 'UPDATE');
  const canDelete = canPermission(rbacSession, 'SITE_POPUP', 'DELETE');
  const { fields, api } = usePopups();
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
        setListError('팝업 목록을 불러오지 못했습니다.');
        toast({
          title: '팝업 목록 조회 실패',
          description: res.message ?? '요청 실패',
          variant: 'destructive',
        });
        return;
      }
      setListError(null);
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch {
      setListError('팝업 목록을 불러오지 못했습니다.');
      toast({
        title: '팝업 목록 조회 실패',
        description: '네트워크 오류가 발생했습니다.',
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
    const channel = (form.channel ?? '').trim();
    const contentType = (form.contentType ?? '').trim();
    if (
      !hasInputValue(title) ||
      !hasInputValue(channel) ||
      !hasInputValue(contentType)
    ) {
      toast({
        title: '팝업 저장 실패',
        description: '제목, 노출 채널, 팝업 본문 형태는 필수입니다.',
        variant: 'destructive',
      });
      return;
    }
    if (contentType === 'IMAGE' && !hasInputValue(form.imageUrl ?? '')) {
      toast({
        title: '팝업 저장 실패',
        description:
          '본문 형태가 이미지형일 때는 이미지 URL(자산에서 선택)이 필요합니다.',
        variant: 'destructive',
      });
      return;
    }
    const ok = await confirmAction('팝업 데이터를 저장하시겠습니까?');
    if (!ok) return;
    const payload = buildPopupWriteRequest(form);
    const res =
      editingId == null
        ? normalizeApiResponse<boolean>(await api.create(payload))
        : normalizeApiResponse<boolean>(await api.update(editingId, payload));
    if (!res.success) {
      toast({
        title: '팝업 저장 실패',
        description: res.message ?? '요청 실패',
        variant: 'destructive',
      });
      return;
    }
    toast({ title: '팝업 저장 완료', variant: 'success' });
    setFormModalOpen(false);
    reset();
    await load();
  };

  const remove = async (id: string) => {
    if (!canDelete) return;
    const ok = await confirmAction(
      `팝업 데이터를 삭제하시겠습니까?\n대상 ID: ${id}`,
    );
    if (!ok) return;
    const res = normalizeApiResponse<boolean>(await api.remove(id));
    if (!res.success) {
      toast({
        title: '팝업 삭제 실패',
        description: res.message ?? '요청 실패',
        variant: 'destructive',
      });
      return;
    }
    toast({ title: '팝업 삭제 완료', variant: 'success' });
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
    () => fields.filter((field) => !POPUP_FILTER_EXCLUDED_KEYS.has(field.key)),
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
    () => fields.filter((field) => !POPUP_GRID_EXCLUDED_KEYS.has(field.key)),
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
        createPopupDataFieldColumn(
          field,
          fieldIndex,
          openEditModal,
          canUpdate,
          popupColumnSizeByKey[field.key] ?? 160,
          popupCenteredColumnKeys.has(field.key)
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
              renderPopupFilterField(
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
            emptyLabel="팝업 데이터가 없습니다."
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
                  팝업 등록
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
      <PopupUpsertModal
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
