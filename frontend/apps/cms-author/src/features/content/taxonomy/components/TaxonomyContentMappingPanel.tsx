'use client';

import { type Dispatch, type SetStateAction, useEffect, useMemo, useState } from 'react';

import { useSiteNodeTree } from '@/features/content/content/hooks/useSiteNode';
import {
  contentListFilterKeyParts,
  type ContentListFilters,
  emptyContentListFilters,
} from '@/features/content/content/lib/content-list-query-params';
import { SERVICE_STATUS_LABELS, WORKFLOW_STATUS_SELECT_KEYS, workflowStatusLabel } from '@/features/content/content/lib/content-status';
import { DEPLOY_QUEUE_STATUS_OPTIONS } from '@/features/content/deploy/types';
import type { ContentResponse } from '@/features/content/types/types/content';
import type { SiteNode } from '@/features/content/types/types/site-node';
import { DatetimeLocalField } from '@/shared/components/FilterControls';
import { ModalShell } from '@/shared/components/ModalShell';
import { useToast } from '@/shared/components/toast/ToastProvider';
import {
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconFilter,
  IconNodes,
  IconPlus,
  IconRotateCcw,
  IconSearch,
  IconX,
} from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import type { ContentPickerSort, TaxonomyContentResponse } from '../services/content-taxonomies';
import { fetchAdminContentsForPicker, fetchTaxonomyGroups } from '../services/content-taxonomies';
import {
  attachTaxonomyToContent,
  type ContentTaxonomyMapResponse,
  detachTaxonomyFromContent,
  fetchContentTaxonomyMappings,
} from '../services/content-taxonomy-mapping';
import type { TaxonomyGroup, TaxonomyTreeNode } from '../types';

import { Button, Card, CardContent, cn,Input, Select } from '@sunset/ui';
import { useMutation, type UseMutationResult, useQuery, useQueryClient } from '@tanstack/react-query';

const PICKER_SIZE = 15;
type MappingFilter = 'all' | 'unmapped' | 'mapped';
const SERVICE_STATUS_LABEL_ENTRIES = Object.entries(SERVICE_STATUS_LABELS) as ReadonlyArray<
  readonly [string, string]
>;

function serviceStatusLabelOf(status: string | null | undefined): string {
  if (status == null || status.length === 0) return '-';
  const hit = SERVICE_STATUS_LABEL_ENTRIES.find(([key]) => key === status);
  return hit?.[1] ?? status;
}


const SORT_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'updatedAt', label: '수정일' },
  { value: 'createdAt', label: '작성일' },
  { value: 'title', label: '제목' },
  { value: 'id', label: 'ID' },
  { value: 'serviceStatus', label: '발행 상태' },
  { value: 'workflowStatus', label: '워크플로 상태' },
];

type SetDraftFn = <K extends keyof ContentListFilters>(key: K, value: ContentListFilters[K]) => void;

function PickerQuickFilters(props: Readonly<{
  draft: ContentListFilters;
  setDraft: SetDraftFn;
  disabled: boolean;
  firstDepthSiteNodeId: string;
  setFirstDepthSiteNodeId: Dispatch<SetStateAction<string>>;
  firstDepthOptions: ReadonlyArray<{ value: string; label: string }>;
}>) {
  const { draft, setDraft, disabled, firstDepthSiteNodeId, setFirstDepthSiteNodeId, firstDepthOptions } = props;
  return (
    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
      <div>
        <label htmlFor="tcm-pick-first-depth" className="mb-0.5 block text-[11px] font-medium text-slate-600">
          1-depth
        </label>
        <Select
          id="tcm-pick-first-depth"
          className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-sm"
          value={firstDepthSiteNodeId}
          onChange={(e) => setFirstDepthSiteNodeId(e.target.value)}
          disabled={disabled}
        >
          {firstDepthOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <label htmlFor="tcm-pick-title" className="mb-0.5 block text-[11px] font-medium text-slate-600">
          제목
        </label>
        <Input
          id="tcm-pick-title"
          className="h-8 text-sm"
          value={draft.title}
          onChange={(e) => setDraft('title', e.target.value)}
          placeholder="제목 부분 일치"
          disabled={disabled}
        />
      </div>
      <div>
        <label htmlFor="tcm-pick-id" className="mb-0.5 block text-[11px] font-medium text-slate-600">
          콘텐츠 ID
        </label>
        <Input
          id="tcm-pick-id"
          className="h-8 text-sm"
          value={draft.id}
          onChange={(e) => setDraft('id', e.target.value.replaceAll(/\D/g, ''))}
          placeholder="숫자 ID"
          disabled={disabled}
        />
      </div>
      <div>
        <label htmlFor="tcm-pick-slug" className="mb-0.5 block text-[11px] font-medium text-slate-600">
          URL (slug)
        </label>
        <Input
          id="tcm-pick-slug"
          className="h-8 text-sm"
          value={draft.slug}
          onChange={(e) => setDraft('slug', e.target.value)}
          disabled={disabled}
        />
      </div>
    </div>
  );
}

function PickerAdvancedFilters(props: Readonly<{
  draft: ContentListFilters;
  setDraft: SetDraftFn;
  disabled: boolean;
  statusOptions: ReadonlyArray<{ value: string; label: string }>;
  serviceStatusOptions: ReadonlyArray<{ value: string; label: string }>;
  workflowStatusOptions: ReadonlyArray<{ value: string; label: string }>;
}>) {
  const { draft, setDraft, disabled, statusOptions, serviceStatusOptions, workflowStatusOptions } = props;
  return (
    <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-200/80 pt-3 sm:grid-cols-2">
      <div>
        <label htmlFor="tcm-pick-author" className="mb-0.5 block text-[11px] font-medium text-slate-600">
          작성자(로그인)
        </label>
        <Input
          id="tcm-pick-author"
          className="h-8 text-sm"
          value={draft.author}
          onChange={(e) => setDraft('author', e.target.value)}
          disabled={disabled}
        />
      </div>
      <div>
        <label htmlFor="tcm-pick-status" className="mb-0.5 block text-[11px] font-medium text-slate-600">
          상태(통합)
        </label>
        <Select
          id="tcm-pick-status"
          className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-sm"
          value={draft.status}
          onChange={(e) => setDraft('status', e.target.value)}
          disabled={disabled}
        >
          {statusOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <label htmlFor="tcm-pick-svc" className="mb-0.5 block text-[11px] font-medium text-slate-600">
          발행 상태
        </label>
        <Select
          id="tcm-pick-svc"
          className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-sm"
          value={draft.serviceStatus}
          onChange={(e) => setDraft('serviceStatus', e.target.value)}
          disabled={disabled}
        >
          {serviceStatusOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <label htmlFor="tcm-pick-wf" className="mb-0.5 block text-[11px] font-medium text-slate-600">
          워크플로 상태
        </label>
        <Select
          id="tcm-pick-wf"
          className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-sm"
          value={draft.workflowStatus}
          onChange={(e) => setDraft('workflowStatus', e.target.value)}
          disabled={disabled}
        >
          {workflowStatusOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </div>
      <DatetimeLocalField
        label="발행 상태 시각(from)"
        value={draft.serviceStatusAtFrom}
        onChange={(v) => setDraft('serviceStatusAtFrom', v)}
        disabled={disabled}
        labelClassName="gap-0.5"
        labelSpanClassName="text-[11px]"
      />
      <DatetimeLocalField
        label="발행 상태 시각(to)"
        value={draft.serviceStatusAtTo}
        onChange={(v) => setDraft('serviceStatusAtTo', v)}
        disabled={disabled}
        labelClassName="gap-0.5"
        labelSpanClassName="text-[11px]"
        timePreset="end"
      />
      <DatetimeLocalField
        label="워크플로 시각(from)"
        value={draft.workflowStatusAtFrom}
        onChange={(v) => setDraft('workflowStatusAtFrom', v)}
        disabled={disabled}
        labelClassName="gap-0.5"
        labelSpanClassName="text-[11px]"
      />
      <DatetimeLocalField
        label="워크플로 시각(to)"
        value={draft.workflowStatusAtTo}
        onChange={(v) => setDraft('workflowStatusAtTo', v)}
        disabled={disabled}
        labelClassName="gap-0.5"
        labelSpanClassName="text-[11px]"
        timePreset="end"
      />
      <div>
        <label htmlFor="tcm-pick-ss-actor" className="mb-0.5 block text-[11px] font-medium text-slate-600">
          발행 상태 작성자
        </label>
        <Input
          id="tcm-pick-ss-actor"
          className="h-8 text-sm"
          value={draft.serviceStatusActor}
          onChange={(e) => setDraft('serviceStatusActor', e.target.value)}
          disabled={disabled}
        />
      </div>
      <div>
        <label htmlFor="tcm-pick-wf-actor" className="mb-0.5 block text-[11px] font-medium text-slate-600">
          워크플로 작성자
        </label>
        <Input
          id="tcm-pick-wf-actor"
          className="h-8 text-sm"
          value={draft.workflowStatusActor}
          onChange={(e) => setDraft('workflowStatusActor', e.target.value)}
          disabled={disabled}
        />
      </div>
    </div>
  );
}

function PickerSortAndActions(props: Readonly<{
  sort: ContentPickerSort;
  setSort: Dispatch<SetStateAction<ContentPickerSort>>;
  mappingFilter: MappingFilter;
  setMappingFilter: Dispatch<SetStateAction<MappingFilter>>;
  disabled: boolean;
  onSearch: () => void;
  onReset: () => void;
}>) {
  return (
    <div className="mt-3 flex flex-wrap items-end gap-2">
      <div className="min-w-0 flex-1 basis-36">
        <label htmlFor="tcm-pick-link-filter" className="mb-0.5 block text-[11px] font-medium text-slate-600">
          연결유무
        </label>
        <Select
          id="tcm-pick-link-filter"
          className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-sm"
          value={props.mappingFilter}
          disabled={props.disabled}
          onChange={(e) => props.setMappingFilter(e.target.value as MappingFilter)}
        >
          <option value="all">전체</option>
          <option value="unmapped">미연결</option>
          <option value="mapped">연결</option>
        </Select>
      </div>
      <div className="min-w-0 flex-1 basis-36">
        <label htmlFor="tcm-pick-sort-by" className="mb-0.5 block text-[11px] font-medium text-slate-600">
          정렬
        </label>
        <Select
          id="tcm-pick-sort-by"
          className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-sm"
          value={props.sort.sortBy}
          disabled={props.disabled}
          onChange={(e) => props.setSort((s) => ({ ...s, sortBy: e.target.value }))}
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </div>
      <div className="min-w-0 flex-1 basis-36">
        <label htmlFor="tcm-pick-sort-dir" className="mb-0.5 block text-[11px] font-medium text-slate-600">
          순서
        </label>
        <Select
          id="tcm-pick-sort-dir"
          className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-sm"
          value={props.sort.sortDir}
          disabled={props.disabled}
          onChange={(e) => props.setSort((s) => ({ ...s, sortDir: e.target.value as 'asc' | 'desc' }))}
        >
          <option value="desc">내림차순</option>
          <option value="asc">오름차순</option>
        </Select>
      </div>
      <div className="ml-auto flex flex-wrap items-end justify-end gap-2">
        <Button type="button" size="sm" variant="outline" disabled={props.disabled} onClick={props.onReset}>
          <IconRotateCcw className="mr-1 h-4 w-4" /> 초기화
        </Button>
        <Button type="button" size="sm" disabled={props.disabled} onClick={props.onSearch}>
          <IconSearch className="mr-1 h-4 w-4" /> 검색
        </Button>
      </div>
    </div>
  );
}

function PickerResultsList(props: Readonly<{
  pickerSeq: number;
  selectedNode: TaxonomyTreeNode | null;
  isLoading: boolean;
  isError: boolean;
  items: ContentResponse[];
  pickerBusy: boolean;
  pickerPage: number;
  pickerTotal: number;
  setPickerPage: Dispatch<SetStateAction<number>>;
  onRequestAttach: (contentId: number) => void;
  mappingFilter: MappingFilter;
  onOpenMappings: (contentId: number, title: string) => void;
  canManageMapping: boolean;
}>) {
  const { pickerSeq, selectedNode, isLoading, isError, items, pickerBusy, pickerPage, pickerTotal, setPickerPage } =
    props;

  if (pickerSeq === 0 && selectedNode != null) {
    return <p className="mt-2 text-xs text-slate-500">조건 입력 후 검색하면 후보 목록이 표시됩니다.</p>;
  }
  if (isError) {
    return <p className="mt-2 text-xs text-red-600">콘텐츠 검색에 실패했습니다.</p>;
  }
  if (!(pickerSeq > 0 && selectedNode != null)) {
    return null;
  }
  const canOpenMappings = props.mappingFilter !== 'unmapped';

  return (
    <div className="mt-3 space-y-2">
      {isLoading ? <p className="text-sm text-slate-500">불러오는 중…</p> : null}
      {!isLoading && items.length === 0 ? <p className="text-sm text-slate-500">조건에 맞는 콘텐츠가 없습니다.</p> : null}
      {!isLoading && items.length > 0 ? (
        <ul className="max-h-[14rem] divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 bg-white">
          {items.map((it) => (
            <li key={it.id} className="flex items-center justify-between gap-2 px-2 py-1.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900" title={it.title}>{it.title}</p>
                <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                  <span className="inline-flex items-center rounded-full bg-accent px-2 py-0.5 text-[10px] font-medium text-foreground ring-1 ring-foreground/30">
                    발행상태: {serviceStatusLabelOf(it.serviceStatus)}
                  </span>
                  <span
                    className="truncate"
                    title={`ID ${it.id}${it.siteNodeNamePath ? ` · ${it.siteNodeNamePath}` : ''}`}
                  >
                    ID {it.id}
                    {it.siteNodeNamePath ? ` · ${it.siteNodeNamePath}` : ''}
                  </span>
                </div>
              </div>
              {canOpenMappings ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="shrink-0"
                  onClick={() => props.onOpenMappings(it.id, it.title)}
                >
                  <IconNodes className="mr-1 h-3.5 w-3.5" /> 연결정보
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="shrink-0"
                disabled={pickerBusy || !props.canManageMapping}
                onClick={() => props.onRequestAttach(it.id)}
              >
                <IconPlus className="mr-1 h-3.5 w-3.5" /> 연결
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {pickerTotal > PICKER_SIZE ? (
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pickerPage <= 0 || pickerBusy}
            onClick={() => setPickerPage((p) => Math.max(0, p - 1))}
          >
            <IconChevronLeft className="mr-1 h-4 w-4" /> 이전
          </Button>
          <p className="text-xs text-slate-500">
            {pickerPage + 1} / {Math.max(1, Math.ceil(pickerTotal / PICKER_SIZE))} · 총 {pickerTotal.toLocaleString('ko-KR')}건
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={(pickerPage + 1) * PICKER_SIZE >= pickerTotal || pickerBusy}
            onClick={() => setPickerPage((p) => p + 1)}
          >
            다음 <IconChevronRight className="ml-1 h-4 w-4" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function LinkedContentsSection(props: Readonly<{
  selectedNode: TaxonomyTreeNode | null;
  selectedNodePath: string | null;
  linkedLoading: boolean;
  linkedTotal: number;
  linkedItems: TaxonomyContentResponse[];
  linkedPage: number;
  linkedPageSize: number;
  onLinkedPageChange: (p: number) => void;
  detachMut: UseMutationResult<void, unknown, number, unknown>;
  onOpenMappings: (contentId: number, title: string) => void;
  onRequestDetach: (contentId: number) => void;
  canManageMapping: boolean;
}>) {
  const p = props;
  return (
    <div className="rounded-lg border border-foreground/40 bg-accent p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-800">[연결된 콘텐츠]</p>
          {p.selectedNode ? (
            <p className="mt-0.5 text-xs text-slate-600">
              선택 분류:{' '}
              <span className="font-medium text-slate-800">
                {p.selectedNodePath && p.selectedNodePath.trim().length > 0 ? p.selectedNodePath : p.selectedNode.name}
              </span>
              <span className="ml-1 text-slate-400">[{p.selectedNode.code}]</span>
            </p>
          ) : null}
        </div>
        <p className="text-xs text-slate-500">{p.linkedLoading ? '…' : `총 ${p.linkedTotal.toLocaleString('ko-KR')}개`}</p>
      </div>
      <div className="mt-2 space-y-2">
        {p.linkedLoading ? <p className="text-sm text-slate-500">불러오는 중…</p> : null}
        {!p.linkedLoading && p.linkedItems.length === 0 ? (
          <p className="text-sm text-slate-500">연결된 콘텐츠가 없습니다.</p>
        ) : null}
        {!p.linkedLoading && p.linkedItems.length > 0 ? (
          <ul className="max-h-[16rem] divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-100">
            {p.linkedItems.map((it, idx) => (
              <li key={it.id} className={cn('flex items-center justify-between gap-2 px-2 py-1.5', idx % 2 === 0 ? 'bg-white' : 'bg-slate-50')}>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900" title={it.title}>{it.title}</p>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                    <span className="inline-flex items-center rounded-full bg-accent px-2 py-0.5 text-[10px] font-medium text-foreground ring-1 ring-foreground/30">
                      발행상태: {serviceStatusLabelOf(it.serviceStatus)}
                    </span>
                    <span
                      className="truncate"
                      title={`ID ${it.id.toLocaleString('ko-KR')}${it.siteNodeNamePath ? ` · ${it.siteNodeNamePath}` : ''}`}
                    >
                      ID {it.id.toLocaleString('ko-KR')}
                      {it.siteNodeNamePath ? ` · ${it.siteNodeNamePath}` : ''}
                    </span>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="shrink-0"
                  onClick={() => p.onOpenMappings(it.id, it.title)}
                >
                  <IconNodes className="mr-1 h-3.5 w-3.5" /> 연결정보
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="shrink-0"
                  disabled={p.detachMut.isPending || p.selectedNode == null || !p.canManageMapping}
                  onClick={() => p.onRequestDetach(it.id)}
                >
                  <IconX className="mr-1 h-3.5 w-3.5" /> 해제
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
        {p.linkedTotal > p.linkedPageSize ? (
          <div className="flex items-center justify-between">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={p.linkedPage <= 0}
              onClick={() => p.onLinkedPageChange(Math.max(0, p.linkedPage - 1))}
            >
              <IconChevronLeft className="mr-1 h-4 w-4" /> 이전
            </Button>
            <p className="text-xs text-slate-500">
              {p.linkedPage + 1} / {Math.max(1, Math.ceil(p.linkedTotal / p.linkedPageSize))}
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={(p.linkedPage + 1) * p.linkedPageSize >= p.linkedTotal}
              onClick={() => p.onLinkedPageChange(p.linkedPage + 1)}
            >
              다음 <IconChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function MappingDetailsModal(props: Readonly<{
  open: boolean;
  title: string;
  rows: ContentTaxonomyMapResponse[];
  groups: TaxonomyGroup[];
  selectedNode: TaxonomyTreeNode | null;
  loading: boolean;
  onClose: () => void;
}>) {
  const titleId = 'taxonomy-content-mapping-details-title';
  return (
    <ModalShell
      open={props.open}
      onClose={props.onClose}
      ariaLabelledBy={titleId}
      innerClassName="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id={titleId} className="text-base font-semibold text-slate-900">
              연결된 분류
            </h2>
            <p className="mt-1 text-sm text-slate-500">{props.title}</p>
          </div>
          <Button type="button" variant="outline" size="sm" className="h-8 w-8 p-0" onClick={props.onClose} aria-label="닫기">
            <IconX className="h-4 w-4" />
          </Button>
        </div>
        {props.loading ? <p className="text-sm text-slate-500">불러오는 중…</p> : null}
        {!props.loading && props.rows.length === 0 ? (
          <p className="text-sm text-slate-500">연결된 분류가 없습니다.</p>
        ) : null}
        {!props.loading && props.rows.length > 0 ? (
          <ul className="max-h-[18rem] space-y-2 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2">
            {props.rows.map((row) => {
              const group = props.groups.find((g) => g.id === row.groupId) ?? null;
              const groupCode = row.groupCode ?? group?.code ?? `ID ${row.groupId}`;
              const selectedNodeMatched = props.selectedNode?.id === row.taxonomyId ? props.selectedNode : null;
              const taxonomyName = row.taxonomyName ?? selectedNodeMatched?.name ?? `ID ${row.taxonomyId}`;
              return (
                <li key={`${row.groupId}-${row.taxonomyId}`} className="rounded-md border border-slate-200 bg-white px-2 py-1.5">
                  <p className="text-sm font-medium text-slate-800">{groupCode} {'>'} {taxonomyName}</p>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </ModalShell>
  );
}

export type TaxonomyContentMappingPanelProps = Readonly<{
  selectedGroupId: number | null;
  selectedNode: (TaxonomyTreeNode & { description?: string | null }) | null;
  selectedNodePath: string | null;
  mappingIncludeDescendants: boolean;
  onMappingIncludeDescendantsChange: (v: boolean) => void;
  linkedLoading: boolean;
  linkedTotal: number;
  linkedItems: TaxonomyContentResponse[];
  linkedPage: number;
  linkedPageSize: number;
  onLinkedPageChange: (p: number) => void;
  onRefreshLinked: () => Promise<unknown>;
  canManageMapping: boolean;
}>;

export function TaxonomyContentMappingPanel(props: TaxonomyContentMappingPanelProps) {
  const qc = useQueryClient();
  const { push } = useToast();
  const { data: siteNodeData } = useSiteNodeTree();
  const [filterExpanded, setFilterExpanded] = useState(false);
  const [draftFilters, setDraftFilters] = useState<ContentListFilters>(() => emptyContentListFilters());
  const [appliedFilters, setAppliedFilters] = useState<ContentListFilters>(() => emptyContentListFilters());
  const [pickerSeq, setPickerSeq] = useState(0);
  const [pickerPage, setPickerPage] = useState(0);
  const [mappingViewerTarget, setMappingViewerTarget] = useState<{ id: number; title: string } | null>(null);
  const [firstDepthSiteNodeId, setFirstDepthSiteNodeId] = useState('');
  const [mappingFilter, setMappingFilter] = useState<MappingFilter>('all');
  const [pickerPanelCollapsed, setPickerPanelCollapsed] = useState(false);
  const [sort, setSort] = useState<ContentPickerSort>({ sortBy: 'updatedAt', sortDir: 'desc' });

  const fk = useMemo(() => contentListFilterKeyParts(appliedFilters), [appliedFilters]);
  const firstDepthOptions = useMemo(() => {
    const siteNodes = siteNodeData?.success ? (siteNodeData.data ?? []) : [];
    const root =
      siteNodes.find(
        (node) => node.parentId == null && (node.path === '' || node.path === '/' || node.path.trim() === ''),
      ) ?? null;
    const firstDepthNodes: SiteNode[] =
      root == null
        ? siteNodes.filter((node) => node.parentId == null)
        : siteNodes.filter((node) => node.parentId === root.id);
    firstDepthNodes.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
    return [{ value: '', label: '전체' }, ...firstDepthNodes.map((node) => ({ value: String(node.id), label: node.name }))];
  }, [siteNodeData]);
  const selectedFirstDepthSiteNodeId = useMemo(() => {
    const n = Number(firstDepthSiteNodeId);
    return Number.isFinite(n) && n > 0 ? n : null;
  }, [firstDepthSiteNodeId]);
  const serviceStatusOptions = useMemo(() => {
    return [{ value: '', label: '전체' }, ...Object.entries(SERVICE_STATUS_LABELS).map(([value, label]) => ({ value, label }))];
  }, []);
  const statusOptions = useMemo(() => {
    return [{ value: '', label: '전체' }, ...DEPLOY_QUEUE_STATUS_OPTIONS.filter((o) => o.value !== '')];
  }, []);
  const workflowStatusOptions = useMemo(() => {
    return [{ value: '', label: '전체' }, ...WORKFLOW_STATUS_SELECT_KEYS.map((key) => ({ value: key, label: workflowStatusLabel(key) }))];
  }, []);
  const groupsQuery = useQuery({
    queryKey: ['taxonomies', 'groups'],
    queryFn: () => fetchTaxonomyGroups(),
    staleTime: 60_000,
  });

  useEffect(() => {
    setDraftFilters(emptyContentListFilters());
    setAppliedFilters(emptyContentListFilters());
    setPickerSeq(0);
    setPickerPage(0);
    setFirstDepthSiteNodeId('');
    setMappingFilter('all');
    setFilterExpanded(false);
  }, [props.selectedNode?.id]);

  useEffect(() => {
    setMappingViewerTarget(null);
  }, [props.selectedNode?.id]);

  const pickerQuery = useQuery({
    queryKey: [
      'taxonomy-content-picker',
      pickerSeq,
      pickerPage,
      PICKER_SIZE,
      sort.sortBy,
      sort.sortDir,
      selectedFirstDepthSiteNodeId,
      mappingFilter,
      ...fk,
    ],
    queryFn: () =>
      fetchAdminContentsForPicker({
        page: pickerPage,
        size: PICKER_SIZE,
        filters: appliedFilters,
        sort,
        siteNodeId: selectedFirstDepthSiteNodeId,
        taxonomyId: props.selectedNode?.id ?? null,
        mappingFilter,
      }),
    enabled: props.selectedNode != null && pickerSeq > 0,
    staleTime: 10_000,
  });

  const attachMut = useMutation({
    mutationFn: (contentId: number) =>
      attachTaxonomyToContent(contentId, props.selectedNode?.id ?? 0),
    onSuccess: async (_data, contentId) => {
      push({ title: '콘텐츠를 이 분류에 연결했습니다.', variant: 'success' });
      await qc.invalidateQueries({ queryKey: ['content-taxonomy-mappings', contentId] });
      if (props.selectedGroupId != null && props.selectedNode != null) {
        props.onLinkedPageChange(0);
        await qc.invalidateQueries({
          queryKey: ['taxonomies', 'contents', props.selectedGroupId, props.selectedNode.id],
        });
        await qc.invalidateQueries({
          queryKey: ['taxonomies', 'contents'],
        });
        await props.onRefreshLinked();
      }
      await pickerQuery.refetch();
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : '연결에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
    },
  });

  const detachMut = useMutation({
    mutationFn: (contentId: number) =>
      detachTaxonomyFromContent(contentId, props.selectedNode?.id ?? 0),
    onSuccess: async (_data, contentId) => {
      push({ title: '연결을 해제했습니다.', variant: 'success' });
      await qc.invalidateQueries({ queryKey: ['content-taxonomy-mappings', contentId] });
      if (props.selectedGroupId != null && props.selectedNode != null) {
        props.onLinkedPageChange(0);
        await qc.invalidateQueries({
          queryKey: ['taxonomies', 'contents', props.selectedGroupId, props.selectedNode.id],
        });
        await qc.invalidateQueries({
          queryKey: ['taxonomies', 'contents'],
        });
        await props.onRefreshLinked();
      }
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : '해제에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
    },
  });

  function runSearch() {
    setAppliedFilters({ ...draftFilters });
    setPickerPage(0);
    setPickerSeq((s) => s + 1);
  }

  function setDraft<K extends keyof ContentListFilters>(key: K, value: ContentListFilters[K]) {
    setDraftFilters((prev) => ({ ...prev, [key]: value }));
  }

  function resetFilters() {
    const empty = emptyContentListFilters();
    setDraftFilters(empty);
    setAppliedFilters(empty);
    setPickerPage(0);
    setMappingFilter('all');
    setPickerSeq((s) => s + 1);
  }

  const pickerData = pickerQuery.data;
  const pickerBusy = pickerQuery.isFetching || attachMut.isPending;
  const pickerDisabled = props.selectedNode == null;
  const mappingViewerQuery = useQuery({
    queryKey: ['content-taxonomy-mappings', mappingViewerTarget?.id ?? 0],
    queryFn: () => fetchContentTaxonomyMappings(mappingViewerTarget?.id ?? 0),
    enabled: mappingViewerTarget != null,
    staleTime: 30_000,
  });

  function openMappingDetails(contentId: number, title: string) {
    setMappingViewerTarget({ id: contentId, title });
  }

  const requestAttach = (contentId: number) => {
    if (!props.canManageMapping) {
      return;
    }
    void (async () => {
      const ok = await confirmAction('선택한 콘텐츠를 현재 분류에 연결하시겠습니까?');
      if (!ok) {
        return;
      }
      attachMut.mutate(contentId);
    })();
  };

  const requestDetach = (contentId: number) => {
    if (!props.canManageMapping) {
      return;
    }
    void (async () => {
      const ok = await confirmAction('선택한 콘텐츠의 분류 연결을 해제하시겠습니까?');
      if (!ok) {
        return;
      }
      detachMut.mutate(contentId);
    })();
  };

  return (
    <Card className="h-full min-h-[28rem] border-foreground/40 bg-accent shadow-sm">
      <CardContent className="space-y-4 p-4">
        <div>
          <p className="text-sm font-semibold text-slate-800">콘텐츠 맵핑</p>
          {props.selectedNode ? (
            <p className="mt-0.5 text-xs text-slate-600">
              선택 분류:{' '}
              <span className="font-medium text-slate-800">
                {props.selectedNodePath && props.selectedNodePath.trim().length > 0 ? props.selectedNodePath : props.selectedNode.name}
              </span>
              <span className="ml-1 text-slate-400">[{props.selectedNode.code}]</span>
            </p>
          ) : (
            <p className="mt-0.5 text-xs text-slate-500">분류 트리에서 분류를 선택하세요.</p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <input
              id="tcm-map-include-desc"
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300"
              checked={props.mappingIncludeDescendants}
              disabled={pickerDisabled}
              onChange={(e) => props.onMappingIncludeDescendantsChange(e.target.checked)}
            />
            <label htmlFor="tcm-map-include-desc" className="cursor-pointer text-sm text-slate-700">
              연결된 콘텐츠 조회 시 하위 분류 포함
            </label>
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 w-7 p-0"
            aria-label={pickerPanelCollapsed ? '콘텐츠 조회 패널 펼치기' : '콘텐츠 조회 패널 접기'}
            title={pickerPanelCollapsed ? '펼치기' : '접기'}
            onClick={() => setPickerPanelCollapsed((v) => !v)}
          >
            <IconChevronDown className={cn('h-4 w-4 transition-transform', pickerPanelCollapsed ? '-rotate-90' : 'rotate-0')} />
          </Button>
        </div>

        {pickerPanelCollapsed ? null : (
          <div className="rounded-lg border border-foreground/40 bg-white p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">콘텐츠 검색 (맵핑 후보)</p>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs"
                onClick={() => setFilterExpanded((v) => !v)}
              >
                <IconFilter className="mr-1 h-3.5 w-3.5" />
                {filterExpanded ? '간단히' : '상세 조건'}
                <IconChevronDown className={cn('ml-0.5 h-3.5 w-3.5 transition', filterExpanded ? 'rotate-180' : '')} />
              </Button>
            </div>

            <PickerQuickFilters
              draft={draftFilters}
              setDraft={setDraft}
              disabled={pickerDisabled}
              firstDepthSiteNodeId={firstDepthSiteNodeId}
              setFirstDepthSiteNodeId={setFirstDepthSiteNodeId}
              firstDepthOptions={firstDepthOptions}
            />
            {filterExpanded ? (
              <PickerAdvancedFilters
                draft={draftFilters}
                setDraft={setDraft}
                disabled={pickerDisabled}
                statusOptions={statusOptions}
                serviceStatusOptions={serviceStatusOptions}
                workflowStatusOptions={workflowStatusOptions}
              />
            ) : null}
            <PickerSortAndActions
              sort={sort}
              setSort={setSort}
              mappingFilter={mappingFilter}
              setMappingFilter={setMappingFilter}
              disabled={pickerDisabled}
              onSearch={runSearch}
              onReset={resetFilters}
            />

            <PickerResultsList
              pickerSeq={pickerSeq}
              selectedNode={props.selectedNode}
              isLoading={pickerQuery.isLoading}
              isError={pickerQuery.isError}
              items={pickerData?.items ?? []}
              pickerBusy={pickerBusy}
              pickerPage={pickerPage}
              pickerTotal={pickerData?.total ?? 0}
              setPickerPage={setPickerPage}
              onRequestAttach={requestAttach}
              mappingFilter={mappingFilter}
              onOpenMappings={openMappingDetails}
              canManageMapping={props.canManageMapping}
            />
          </div>
        )}

        <LinkedContentsSection
          selectedNode={props.selectedNode}
          selectedNodePath={props.selectedNodePath}
          linkedLoading={props.linkedLoading}
          linkedTotal={props.linkedTotal}
          linkedItems={props.linkedItems}
          linkedPage={props.linkedPage}
          linkedPageSize={props.linkedPageSize}
          onLinkedPageChange={props.onLinkedPageChange}
          detachMut={detachMut}
          onOpenMappings={openMappingDetails}
          onRequestDetach={requestDetach}
          canManageMapping={props.canManageMapping}
        />
      </CardContent>
      <MappingDetailsModal
        open={mappingViewerTarget != null}
        title={mappingViewerTarget?.title ?? ''}
        rows={mappingViewerQuery.data ?? []}
        groups={groupsQuery.data ?? []}
        selectedNode={props.selectedNode}
        loading={mappingViewerQuery.isLoading}
        onClose={() => setMappingViewerTarget(null)}
      />
    </Card>
  );
}

