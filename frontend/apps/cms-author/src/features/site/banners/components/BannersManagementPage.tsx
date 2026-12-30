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
import type {
  BannerStatsItem,
  BannerTargeting,
  BannerWriteRequest,
} from '@/features/site/banners/types';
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
  if (fieldKey === 'locale') {
    return typeof value === 'string' && value.length > 0 ? value : '모든 언어';
  }
  if (fieldKey === 'abGroup') {
    return typeof value === 'string' && value.length > 0 ? value : '-';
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
  locale: 110,
  abGroup: 160,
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
  'locale',
]);

function renderBannerFilterField(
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

function buildBannerTargeting(
  form: Record<string, string>,
): BannerTargeting | null {
  const targeting: {
    visitor?: 'NEW' | 'RETURNING';
    device?: 'MOBILE' | 'TABLET' | 'DESKTOP';
    hourFrom?: number;
    hourTo?: number;
    weekdays?: number[];
  } = {};
  if (form.targetVisitor === 'NEW' || form.targetVisitor === 'RETURNING') {
    targeting.visitor = form.targetVisitor;
  }
  if (
    form.targetDevice === 'MOBILE' ||
    form.targetDevice === 'TABLET' ||
    form.targetDevice === 'DESKTOP'
  ) {
    targeting.device = form.targetDevice;
  }
  const hourFrom = parseOptionalInt(form.targetHourFrom ?? '');
  if (hourFrom != null && hourFrom >= 0 && hourFrom <= 23) {
    targeting.hourFrom = hourFrom;
  }
  const hourTo = parseOptionalInt(form.targetHourTo ?? '');
  if (hourTo != null && hourTo >= 0 && hourTo <= 23) {
    targeting.hourTo = hourTo;
  }
  const weekdays = (form.targetWeekdays ?? '')
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6);
  if (weekdays.length > 0 && weekdays.length < 7) {
    targeting.weekdays = [...new Set(weekdays)].sort((a, b) => a - b);
  }
  return Object.keys(targeting).length > 0 ? targeting : null;
}

function buildBannerWriteRequest(
  form: Record<string, string>,
): BannerWriteRequest {
  const abGroup = (form.abGroup ?? '').trim();
  const abVariant = (form.abVariant ?? '').trim();
  const abEnabled = abGroup.length > 0 && abVariant.length > 0;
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
    locale: hasInputValue(form.locale ?? '') ? (form.locale ?? '').trim() : null,
    targeting: buildBannerTargeting(form),
    abGroup: abEnabled ? abGroup : null,
    abVariant: abEnabled ? abVariant : null,
    abWeight: parseOptionalInt(form.abWeight ?? ''),
  };
}

/** 수정 폼 초기값: 목록 행의 타게팅·A/B 값을 입력 필드 형태로 펼친다. */
function bannerExtraFormValues(row: Row): Record<string, string> {
  const targeting =
    row.targeting != null && typeof row.targeting === 'object'
      ? (row.targeting as Record<string, unknown>)
      : {};
  const weekdays = Array.isArray(targeting.weekdays)
    ? targeting.weekdays.join(',')
    : '';
  return {
    targetVisitor: toDisplayText(targeting.visitor),
    targetDevice: toDisplayText(targeting.device),
    targetHourFrom: toDisplayText(targeting.hourFrom),
    targetHourTo: toDisplayText(targeting.hourTo),
    targetWeekdays: weekdays,
    abVariant: toDisplayText(row.abVariant),
    abWeight: toDisplayText(row.abWeight),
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


/** A/B 자동 승자 상태 문구. 기본값은 자동 적용 켜짐·변형별 최소 노출 1,000회다. */
function abStatusLabel(item: BannerStatsItem): string {
  if (!item.abGroup) return '-';
  const min = (item.abMinImpressions ?? 1000).toLocaleString();
  switch (item.abStatus) {
    case 'AUTO_WINNER':
      return '승자 고정됨 (자동)';
    case 'AUTO_ELIMINATED':
      return '탈락 고정됨 (자동)';
    case 'MANUAL_FIXED':
      return '승자 고정됨 (수동)';
    case 'MANUAL_ELIMINATED':
      return '탈락 고정됨 (수동)';
    case 'MANUAL_ADJUSTED':
      return '자동 고정 후 수동 조정됨';
    case 'TIE':
      return 'CTR 동률 — 자동 고정 보류';
    case 'DISABLED':
      return '자동 적용 꺼짐';
    case 'INACTIVE':
      return '판정 제외 (비활성·단일 변형)';
    default:
      return `판정 전 (변형별 노출 ${min}회 도달 시 CTR 최고 변형 자동 고정)`;
  }
}

export function BannersManagementPage() {
  const { session: rbacSession } = useRbacSession();
  const canCreate = canPermission(rbacSession, 'SITE_BANNER', 'CREATE');
  const canUpdate = canPermission(rbacSession, 'SITE_BANNER', 'UPDATE');
  const canDelete = canPermission(rbacSession, 'SITE_BANNER', 'DELETE');
  const { fields, api } = useBanners();
  const { push: toast } = useToast();
  const [rows, setRows] = useState<readonly Row[]>([]);
  const [stats, setStats] = useState<readonly BannerStatsItem[]>([]);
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

  // A/B 성과(노출·클릭·CTR)는 목록과 별도로 조회한다. 실패해도 목록은 유지한다.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = normalizeApiResponse<readonly BannerStatsItem[]>(
          await api.stats(),
        );
        if (!cancelled && res.success && res.data != null) {
          setStats(res.data);
        }
      } catch {
        // 성과 조회 실패는 목록 사용을 막지 않는다.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [api, rows]);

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
      setForm({
        ...fields.reduce<Record<string, string>>((acc, field) => {
          acc[field.key] = toDisplayText(
            row[field.key] ?? clearFieldValue(field),
          );
          return acc;
        }, {}),
        ...bannerExtraFormValues(row),
      });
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
        {stats.length > 0 ? (
          <section
            aria-label="배너 성과"
            className="rounded-xl border border-slate-200 bg-white p-4"
          >
            <h2 className="text-sm font-semibold text-slate-800">
              배너 성과 (노출·클릭)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              A/B 그룹은 전 변형이 최소 노출 수(기본 변형별 1,000회)에
              도달하면 CTR이 가장 높은 변형이 자동으로 승자 고정(가중치
              100)됩니다. 동률이면 보류하고, 고정 후 수동 조정하면 그 값이
              유지됩니다.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 pr-3 font-semibold">배너</th>
                    <th className="py-2 pr-3 font-semibold">슬롯</th>
                    <th className="py-2 pr-3 font-semibold">A/B 그룹·변형</th>
                    <th className="py-2 pr-3 text-right font-semibold">가중치</th>
                    <th className="py-2 pr-3 text-right font-semibold">노출</th>
                    <th className="py-2 pr-3 text-right font-semibold">클릭</th>
                    <th className="py-2 pr-3 text-right font-semibold">CTR</th>
                    <th className="py-2 font-semibold">A/B 상태</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.map((item) => (
                    <tr
                      key={item.bannerId}
                      className="border-b border-slate-100 last:border-0"
                    >
                      <td className="py-2 pr-3 font-medium text-slate-800">
                        {item.title}
                      </td>
                      <td className="py-2 pr-3 text-slate-600">
                        {item.placementCode}
                      </td>
                      <td className="py-2 pr-3 text-slate-600">
                        {item.abGroup
                          ? `${item.abGroup} · ${item.abVariant ?? '-'}`
                          : '-'}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums text-slate-600">
                        {item.abGroup ? (item.abWeight ?? 50) : '-'}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {item.impressions.toLocaleString()}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {item.clicks.toLocaleString()}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {item.ctr.toFixed(2)}%
                      </td>
                      <td className="py-2 text-slate-600">
                        {abStatusLabel(item)}
                        {item.abWinnerAt
                          ? ` · ${new Date(item.abWinnerAt).toLocaleString()}`
                          : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}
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
