'use client';

import {
  type ChangeEvent,
  type Dispatch,
  type SetStateAction,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useSystemAdminHeaderSetActions } from '@/features/admin-layout/context/SystemAdminHeaderActionsContext';
import {
  PermissionDenied,
  PermissionSessionLoading,
} from '@/features/system/rbac/components/PermissionGate';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { FormFieldLabel } from '@/shared/components/field-label';
import { ModalShell } from '@/shared/components/ModalShell';
import { useToast } from '@/shared/components/toast/ToastProvider';
import {
  IconChevronDown,
  IconChevronRight,
  IconChevronsDown,
  IconChevronsUp,
  IconEye,
  IconPencil,
  IconPlus,
  IconSave,
  IconSearch,
  IconTrash,
  IconX,
} from '@/shared/components/ui-icons';
import { confirmAction } from '@/shared/lib/confirm-action';

import {
  isValidTaxonomyNodeCode,
  normalizeTaxonomyNodeCodeInput,
  TAXONOMY_NODE_CODE_DUP_MSG,
  TAXONOMY_NODE_CODE_INVALID_MSG,
} from '../lib/taxonomy-node-code';
import {
  createTaxonomyGroup,
  createTaxonomyNode,
  deleteTaxonomyGroup,
  deleteTaxonomyNode,
  fetchTaxonomyChildren,
  fetchTaxonomyContents,
  fetchTaxonomyGroups,
  fetchTaxonomyNodeCodeAvailability,
  fetchTaxonomyNodeDeleteCheck,
  fetchTaxonomyRoot,
  fetchTaxonomySearch,
  moveTaxonomyNode,
  type TaxonomyContentRow,
  updateTaxonomyGroup,
  updateTaxonomyNode,
} from '../services/content-taxonomies';
import type { TaxonomyGroup, TaxonomyNodeUpsert, TaxonomyTreeNode } from '../types';
import TaxonomyContentMappingPanel from './TaxonomyContentMappingPanel';

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Button, Card, CardContent, cn,Input, Select } from '@sunset/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

type SelectedNode = TaxonomyTreeNode & { description?: string | null };

function pickDefaultGroupId(selectedGroupId: number | null, groups: TaxonomyGroup[]): number | null {
  if (selectedGroupId != null) return null;
  const firstId = groups[0]?.id;
  return firstId ?? null;
}

function emptyContentsResult(page: number, size: number) {
  return { total: 0, page, size, items: [] as TaxonomyContentRow[] };
}

function normalizeTaxonomyGroupCodeInput(s: string) {
  return s.toUpperCase().replaceAll(/[^A-Z0-9_]/g, '');
}

function isValidTaxonomyGroupCode(s: string) {
  return /^[A-Z0-9_]{1,64}$/.test(s);
}

function collectLoadedTaxonomyNodeMap(params: {
  selected: SelectedNode;
  rootNodes: TaxonomyTreeNode[];
  selectedGroupId: number | null;
  expandedIds: Set<number>;
  getChildren: (parentId: number) => TaxonomyTreeNode[] | undefined;
}) {
  const { selected, rootNodes, selectedGroupId, expandedIds, getChildren } = params;
  const nodeMap = new Map<number, TaxonomyTreeNode | SelectedNode>();
  for (const root of rootNodes) {
    nodeMap.set(root.id, root);
  }
  if (selectedGroupId == null) {
    nodeMap.set(selected.id, selected);
    return nodeMap;
  }
  for (const expandedId of expandedIds) {
    const childNodes = getChildren(expandedId);
    if (childNodes == null) continue;
    for (const child of childNodes) {
      nodeMap.set(child.id, child);
    }
  }
  nodeMap.set(selected.id, selected);
  return nodeMap;
}

function buildTaxonomyNamePath(selected: SelectedNode, nodeMap: Map<number, TaxonomyTreeNode | SelectedNode>) {
  const visited = new Set<number>();
  const names: string[] = [];
  let cursor: (TaxonomyTreeNode | SelectedNode) | undefined = selected;
  while (cursor != null) {
    names.unshift(cursor.name);
    if (cursor.parentId == null) break;
    if (visited.has(cursor.id)) break;
    visited.add(cursor.id);
    cursor = nodeMap.get(cursor.parentId);
  }
  return names.join(' > ');
}

function buildSelectedNodePathText(params: {
  selected: SelectedNode | null;
  rootNodes: TaxonomyTreeNode[];
  selectedGroupId: number | null;
  expandedIds: Set<number>;
  getChildren: (parentId: number) => TaxonomyTreeNode[] | undefined;
}) {
  const { selected, rootNodes, selectedGroupId, expandedIds, getChildren } = params;
  if (selected == null) return null;
  const nodeMap = collectLoadedTaxonomyNodeMap({
    selected,
    rootNodes,
    selectedGroupId,
    expandedIds,
    getChildren,
  });
  return buildTaxonomyNamePath(selected, nodeMap);
}

function applyNormalizedInputWhenNotComposing(
  e: ChangeEvent<HTMLInputElement>,
  normalizer: (s: string) => string,
  setValue: (v: string) => void,
) {
  setValue(normalizer(e.target.value));
}

function CreateTaxonomyGroupModal(props: Readonly<{
  open: boolean;
  onClose: () => void;
  code: string;
  name: string;
  description: string;
  enabled: boolean;
  setCode: (v: string) => void;
  setName: (v: string) => void;
  setDescription: (v: string) => void;
  setEnabled: (v: boolean) => void;
  onSubmit: () => void;
  canSubmit: boolean;
  submitting: boolean;
  codeInvalid: boolean;
}>) {
  const titleId = 'taxonomy-create-group-modal-title';
  return (
    <ModalShell
      open={props.open}
      onClose={props.onClose}
      ariaLabelledBy={titleId}
      innerClassName="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id={titleId} className="text-base font-semibold text-slate-900">
              분류 그룹 추가
            </h2>
            <p className="mt-1 text-sm text-slate-500">새 텍사너미 그룹(별도 트리)을 만듭니다.</p>
          </div>
          <Button type="button" variant="outline" size="sm" className="h-8 w-8 p-0" onClick={props.onClose} aria-label="닫기">
            <IconX className="h-4 w-4" />
          </Button>
        </div>
        <div className="space-y-3">
          <div>
            <label htmlFor="taxonomy-group-code" className="mb-1 block">
              <FormFieldLabel required>그룹 코드</FormFieldLabel>
            </label>
            <Input
              id="taxonomy-group-code"
              value={props.code}
              onChange={(e) =>
                applyNormalizedInputWhenNotComposing(
                  e,
                  normalizeTaxonomyGroupCodeInput,
                  props.setCode,
                )
              }
              onBlur={(e) => props.setCode(normalizeTaxonomyGroupCodeInput(e.target.value))}
              placeholder="예: REGION, TOPIC2"
              autoComplete="off"
            />
            <p className="mt-1 text-xs text-slate-500">대문자·숫자·밑줄(_)만 허용됩니다.</p>
            {props.codeInvalid && props.code.length > 0 ? (
              <p className="mt-1 text-xs text-red-600">코드 형식을 확인하세요. (1~64자)</p>
            ) : null}
          </div>
          <div>
            <label htmlFor="taxonomy-group-name" className="mb-1 block">
              <FormFieldLabel required>표시명</FormFieldLabel>
            </label>
            <Input id="taxonomy-group-name" value={props.name} onChange={(e) => props.setName(e.target.value)} placeholder="예: 지역 분류" />
          </div>
          <div>
            <label htmlFor="taxonomy-group-desc" className="mb-1 block">
              <FormFieldLabel required={false}>설명 (선택)</FormFieldLabel>
            </label>
            <textarea
              id="taxonomy-group-desc"
              className="min-h-[4rem] w-full resize-y rounded-md border border-slate-200 bg-white p-2 text-sm"
              value={props.description}
              onChange={(e) => props.setDescription(e.target.value)}
            />
          </div>
          <div>
            <p className="mb-1 text-sm font-medium text-slate-700">상태</p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={props.enabled ? 'default' : 'outline'}
                onClick={() => props.setEnabled(true)}
              >
                <IconEye className="mr-1 h-4 w-4" /> 활성
              </Button>
              <Button
                type="button"
                size="sm"
                variant={props.enabled ? 'outline' : 'default'}
                onClick={() => props.setEnabled(false)}
              >
                <IconX className="mr-1 h-4 w-4" /> 비활성
              </Button>
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" disabled={!props.canSubmit || props.submitting} onClick={props.onSubmit}>
            <IconPlus className="mr-1 h-4 w-4" /> 추가
          </Button>
        </div>
      </div>
    </ModalShell>
  );
}

function EditTaxonomyGroupModal(props: Readonly<{
  open: boolean;
  onClose: () => void;
  draft: TaxonomyGroup | null;
  setDraft: Dispatch<SetStateAction<TaxonomyGroup | null>>;
  onSave: () => void;
  canSave: boolean;
  saving: boolean;
  codeInvalid: boolean;
  onHardDelete: () => void;
  deleting: boolean;
  canDelete: boolean;
}>) {
  const titleId = 'taxonomy-edit-group-modal-title';
  const d = props.draft;
  return (
    <ModalShell
      open={props.open && d != null}
      onClose={props.onClose}
      ariaLabelledBy={titleId}
      innerClassName="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
    >
      {d == null ? null : (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 id={titleId} className="text-base font-semibold text-slate-900">
                그룹 수정
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                현재 그룹: {d.name} <span className="text-slate-400">({d.code})</span>
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" className="h-8 w-8 p-0" onClick={props.onClose} aria-label="닫기">
              <IconX className="h-4 w-4" />
            </Button>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="taxonomy-group-edit-code" className="mb-1 block">
                <FormFieldLabel required>그룹 코드</FormFieldLabel>
              </label>
              <Input
                id="taxonomy-group-edit-code"
                value={d.code}
                onChange={(e) =>
                  applyNormalizedInputWhenNotComposing(
                    e,
                    normalizeTaxonomyGroupCodeInput,
                    (v) => props.setDraft({ ...d, code: v }),
                  )
                }
                onBlur={(e) => props.setDraft({ ...d, code: normalizeTaxonomyGroupCodeInput(e.target.value) })}
                autoComplete="off"
              />
              {props.codeInvalid && d.code.length > 0 ? (
                <p className="mt-1 text-xs text-red-600">코드 형식을 확인하세요. (1~64자)</p>
              ) : null}
            </div>
            <div>
              <label htmlFor="taxonomy-group-edit-name" className="mb-1 block">
                <FormFieldLabel required>표시명</FormFieldLabel>
              </label>
              <Input
                id="taxonomy-group-edit-name"
                value={d.name}
                onChange={(e) => props.setDraft({ ...d, name: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="taxonomy-group-edit-desc" className="mb-1 block">
                <FormFieldLabel required={false}>설명 (선택)</FormFieldLabel>
              </label>
              <textarea
                id="taxonomy-group-edit-desc"
                className="min-h-[4rem] w-full resize-y rounded-md border border-slate-200 bg-white p-2 text-sm"
                value={d.description ?? ''}
                onChange={(e) => props.setDraft({ ...d, description: e.target.value })}
              />
            </div>
            <div>
              <p className="mb-1 text-sm font-medium text-slate-700">상태</p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={d.enabled ? 'default' : 'outline'}
                  onClick={() => props.setDraft({ ...d, enabled: true })}
                >
                  <IconEye className="mr-1 h-4 w-4" /> 활성
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={d.enabled ? 'outline' : 'default'}
                  onClick={() => props.setDraft({ ...d, enabled: false })}
                >
                  <IconX className="mr-1 h-4 w-4" /> 비활성
                </Button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            {props.canDelete ? (
              <Button type="button" variant="destructive" disabled={props.deleting} onClick={props.onHardDelete}>
                <IconTrash className="mr-1 h-4 w-4" /> 삭제
              </Button>
            ) : null}
            <Button type="button" disabled={!props.canSave || props.saving} onClick={props.onSave}>
              <IconSave className="mr-1 h-4 w-4" /> 저장
            </Button>
          </div>
        </div>
      )}
    </ModalShell>
  );
}

function EditTaxonomyNodeModal(props: Readonly<{
  open: boolean;
  onClose: () => void;
  draft: SelectedNode | null;
  setDraft: Dispatch<SetStateAction<SelectedNode | null>>;
  onSave: () => void;
  canSave: boolean;
  saving: boolean;
  codeFeedback: string | null;
  deleting: boolean;
  canHardDelete: boolean | null;
  onHardDelete: () => void;
  deletePreview: { childCount: number; mappingCount: number } | null;
  canDelete: boolean;
}>) {
  const titleId = 'taxonomy-edit-node-modal-title';
  const d = props.draft;
  return (
    <ModalShell
      open={props.open && d != null}
      onClose={props.onClose}
      ariaLabelledBy={titleId}
      innerClassName="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
    >
      {d == null ? null : (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 id={titleId} className="text-base font-semibold text-slate-900">
                분류 속성
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {d.name} <span className="text-slate-400">({d.code})</span>
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" className="h-8 w-8 p-0" onClick={props.onClose} aria-label="닫기">
              <IconX className="h-4 w-4" />
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label htmlFor="taxonomy-edit-code" className="mb-1 block">
                <FormFieldLabel required>코드</FormFieldLabel>
              </label>
              <Input
                id="taxonomy-edit-code"
                value={d.code}
                onChange={(e) =>
                  applyNormalizedInputWhenNotComposing(
                    e,
                    normalizeTaxonomyNodeCodeInput,
                    (v) => props.setDraft({ ...d, code: v }),
                  )
                }
                onBlur={(e) =>
                  props.setDraft({ ...d, code: normalizeTaxonomyNodeCodeInput(e.target.value) })
                }
                autoComplete="off"
              />
              <p className="mt-1 text-xs text-slate-500">대문자 영문(A–Z)과 밑줄(_)만 입력할 수 있습니다.</p>
              {props.codeFeedback ? <p className="mt-1 text-xs text-red-600">{props.codeFeedback}</p> : null}
            </div>
            <div>
              <label htmlFor="taxonomy-edit-name" className="mb-1 block">
                <FormFieldLabel required>표시명</FormFieldLabel>
              </label>
              <Input
                id="taxonomy-edit-name"
                value={d.name}
                onChange={(e) => props.setDraft({ ...d, name: e.target.value })}
              />
            </div>
            <div className="md:col-span-2">
              <p className="mb-1 text-sm font-medium text-slate-700">상태</p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={d.enabled ? 'default' : 'outline'}
                  onClick={() => props.setDraft({ ...d, enabled: true })}
                >
                  <IconEye className="mr-1 h-4 w-4" /> 활성
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={d.enabled ? 'outline' : 'default'}
                  onClick={() => props.setDraft({ ...d, enabled: false })}
                >
                  <IconX className="mr-1 h-4 w-4" /> 비활성
                </Button>
                <span className="text-xs text-slate-500">자식 수: {d.childCount.toLocaleString('ko-KR')}</span>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="taxonomy-edit-desc" className="mb-1 block">
              <FormFieldLabel required={false}>설명 (선택)</FormFieldLabel>
            </label>
            <textarea
              id="taxonomy-edit-desc"
              className="min-h-[6rem] w-full resize-y rounded-md border border-slate-200 bg-white p-2 text-sm"
              value={d.description ?? ''}
              onChange={(e) => props.setDraft({ ...d, description: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            {props.canDelete ? (
              <Button
                type="button"
                variant="destructive"
                disabled={props.deleting}
                onClick={props.onHardDelete}
              >
                <IconTrash className="mr-1 h-4 w-4" /> 삭제
              </Button>
            ) : null}
            <Button type="button" disabled={!props.canSave || props.saving} onClick={props.onSave}>
              <IconSave className="mr-1 h-4 w-4" /> 저장
            </Button>
          </div>
        </div>
      )}
    </ModalShell>
  );
}

function CreateTaxonomyNodeModal(props: Readonly<{
  open: boolean;
  onClose: () => void;
  parentId: number | null;
  code: string;
  name: string;
  setCode: (v: string) => void;
  setName: (v: string) => void;
  onSubmit: () => void;
  canSubmit: boolean;
  codeFeedback: string | null;
}>) {
  const titleId = 'taxonomy-create-modal-title';
  return (
    <ModalShell
      open={props.open}
      onClose={props.onClose}
      ariaLabelledBy={titleId}
      innerClassName="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id={titleId} className="text-base font-semibold text-slate-900">
              {props.parentId == null ? '루트 분류 추가' : '하위 분류 추가'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {props.parentId == null ? '새 루트 분류를 생성합니다.' : '선택한 분류의 하위 분류를 생성합니다.'}
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" className="h-8 w-8 p-0" onClick={props.onClose} aria-label="닫기">
            <IconX className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-3">
        <div>
          <label htmlFor="taxonomy-create-code" className="mb-1 block">
            <FormFieldLabel required>코드</FormFieldLabel>
          </label>
          <Input
            id="taxonomy-create-code"
            value={props.code}
            onChange={(e) =>
              applyNormalizedInputWhenNotComposing(
                e,
                normalizeTaxonomyNodeCodeInput,
                props.setCode,
              )
            }
            onBlur={(e) => props.setCode(normalizeTaxonomyNodeCodeInput(e.target.value))}
            placeholder="예: CATEGORY_NEWS"
            autoComplete="off"
          />
          <p className="mt-1 text-xs text-slate-500">대문자 영문(A–Z)과 밑줄(_)만 입력할 수 있습니다.</p>
          {props.codeFeedback ? <p className="mt-1 text-xs text-red-600">{props.codeFeedback}</p> : null}
        </div>
        <div>
          <label htmlFor="taxonomy-create-name" className="mb-1 block">
            <FormFieldLabel required>표시명</FormFieldLabel>
          </label>
          <Input
            id="taxonomy-create-name"
            value={props.name}
            onChange={(e) => props.setName(e.target.value)}
            placeholder="예: 뉴스"
          />
        </div>
      </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="button" disabled={!props.canSubmit} onClick={props.onSubmit}>
            <IconPlus className="mr-1 h-4 w-4" /> 생성
          </Button>
        </div>
      </div>
    </ModalShell>
  );
}

function groupLabel(g: TaxonomyGroup) {
  return `${g.name} (${g.code})`;
}

function safeNumber(v: string, fallback: number) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function parseIdsCsv(csv: string | null | undefined): number[] {
  if (!csv) return [];
  return csv
    .split(',')
    .map(Number)
    .filter((n) => Number.isFinite(n) && n > 0);
}

async function safeFetchTaxonomySearch(p: {
  selectedGroupId: number | null;
  searchText: string;
  includeDisabled: boolean;
}) {
  if (p.selectedGroupId == null) return [];
  return fetchTaxonomySearch({
    groupId: p.selectedGroupId,
    q: p.searchText.trim(),
    includeDisabled: p.includeDisabled,
  });
}

async function safeFetchTaxonomyContents(p: {
  selectedGroupId: number | null;
  selected: SelectedNode | null;
  contentsPage: number;
  contentsSize: number;
  includeDescendants: boolean;
}) {
  if (p.selectedGroupId == null || p.selected == null) return emptyContentsResult(p.contentsPage, p.contentsSize);
  return fetchTaxonomyContents({
    groupId: p.selectedGroupId,
    taxonomyId: p.selected.id,
    includeDescendants: p.includeDescendants,
    page: p.contentsPage,
    size: p.contentsSize,
  });
}

function renderTreeChildSection(props: Readonly<{
  isExpanded: boolean;
  isLoading: boolean;
  children: TaxonomyTreeNode[];
  paddingLeft: number;
  level: number;
  groupId: number;
  includeDisabled: boolean;
  expandedIds: ReadonlySet<number>;
  onToggleExpand: (id: number) => void;
  selectedId: number | null;
  onSelect: (node: TaxonomyTreeNode) => void;
  onOpenNodeProps?: (node: TaxonomyTreeNode) => void;
}>) {
  if (!props.isExpanded) return null;
  if (props.isLoading) {
    return (
      <div className="px-2 py-1 text-xs text-slate-500" style={{ paddingLeft: props.paddingLeft }}>
        불러오는 중…
      </div>
    );
  }
  if (props.children.length === 0) return null;
  return props.children.map((ch) => (
    <TreeNodeRow
      key={ch.id}
      node={ch}
      level={props.level + 1}
      groupId={props.groupId}
      includeDisabled={props.includeDisabled}
      expandedIds={props.expandedIds}
      onToggleExpand={props.onToggleExpand}
      selectedId={props.selectedId}
      onSelect={props.onSelect}
      onOpenNodeProps={props.onOpenNodeProps}
    />
  ));
}

function TreeNodeRow(props: Readonly<{
  node: TaxonomyTreeNode;
  level: number;
  groupId: number;
  includeDisabled: boolean;
  expandedIds: ReadonlySet<number>;
  onToggleExpand: (id: number) => void;
  selectedId: number | null;
  onSelect: (node: TaxonomyTreeNode) => void;
  onOpenNodeProps?: (node: TaxonomyTreeNode) => void;
}>) {
  const { node, level, groupId, includeDisabled } = props;
  const sortable = useSortable({ id: node.id, data: { parentId: node.parentId } });
  const style = {
    transform: CSS.Transform.toString(sortable.transform),
    transition: sortable.transition,
  } as const;
  const isExpanded = props.expandedIds.has(node.id);

  const childQuery = useQuery({
    queryKey: ['taxonomies', 'children', groupId, node.id, includeDisabled],
    queryFn: () => fetchTaxonomyChildren({ groupId, parentId: node.id, includeDisabled }),
    enabled: isExpanded && node.childCount > 0,
    staleTime: 30_000,
  });
  const children = childQuery.data ?? [];

  const canExpand = node.childCount > 0;
  const paddingLeft = (level + 1) * 20 + 30;
  const childSection = renderTreeChildSection({
    isExpanded,
    isLoading: childQuery.isLoading,
    children,
    paddingLeft,
    level,
    groupId,
    includeDisabled,
    expandedIds: props.expandedIds,
    onToggleExpand: props.onToggleExpand,
    selectedId: props.selectedId,
    onSelect: props.onSelect,
    onOpenNodeProps: props.onOpenNodeProps,
  });

  return (
    <div ref={sortable.setNodeRef} style={style} className={cn('min-w-0', sortable.isDragging ? 'opacity-70' : '')}>
      <div
        {...sortable.attributes}
        {...sortable.listeners}
        className={cn(
          'flex w-full items-center gap-1 rounded-md border border-blue-100/40 px-1.5 py-1 text-left text-sm transition-colors',
          props.selectedId === node.id ? 'border-slate-200 bg-white shadow-sm' : 'hover:border-slate-200/80 hover:bg-white/70',
          node.enabled ? 'text-slate-900' : 'text-slate-400',
        )}
      >
        <span className="flex shrink-0 items-center" aria-hidden>
          {Array.from({ length: Math.max(0, level - 1) }).map((_, idx) => (
            <span key={`guide-${node.id}-${idx}`} className="relative h-5 w-4">
              <span className="absolute left-2 top-0 h-5 w-px bg-blue-300" />
            </span>
          ))}
          {level > 0 ? (
            <span className="relative h-5 w-4">
              <span className="absolute left-2 top-0 h-2.5 w-px bg-blue-300" />
              <span className="absolute left-2 top-2.5 h-px w-3 bg-blue-300" />
              <span className="absolute left-[13px] top-2 h-1.5 w-1.5 rounded-full bg-blue-400" />
            </span>
          ) : null}
        </span>
        <span className="shrink-0">
          {canExpand ? (
            <button
              type="button"
              aria-label={isExpanded ? '접기' : '펼치기'}
              className="rounded p-0.5 hover:bg-slate-200/60"
              onClick={(e) => {
                e.stopPropagation();
                props.onToggleExpand(node.id);
              }}
            >
              {isExpanded ? <IconChevronDown className="h-4 w-4" /> : <IconChevronRight className="h-4 w-4" />}
            </button>
          ) : (
            <span className="inline-block h-4 w-4" aria-hidden />
          )}
        </span>
        <button type="button" className="flex min-w-0 flex-1 items-center gap-2 py-0.5 text-left" onClick={() => props.onSelect(node)}>
          <span className="min-w-0 flex-1 truncate" title={node.name}>{node.name}</span>
          <span className="shrink-0 text-xs tabular-nums text-slate-400">{node.childCount}</span>
        </button>
        {props.onOpenNodeProps ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 w-7 shrink-0 p-0 text-slate-500"
            aria-label="분류 속성"
            title="분류 속성"
            onClick={(e) => {
              e.stopPropagation();
              props.onOpenNodeProps?.(node);
            }}
          >
            <IconPencil className="h-3.5 w-3.5" />
          </Button>
        ) : null}
      </div>

      {isExpanded ? (
        <div className="mt-0.5 ml-1 border-l-2 border-blue-300 pl-2">
          {children.length > 0 ? (
            <SortableContext items={children.map((ch) => ch.id)} strategy={verticalListSortingStrategy}>
              {childSection}
            </SortableContext>
          ) : (
            childSection
          )}
        </div>
      ) : null}
    </div>
  );
}

export default function ContentTaxonomiesPage() { // NOSONAR - page-level UI composition; logic is covered by extracted helpers/services
  const { session: rbacSession, loading: sessionLoading } = useRbacSession();
  const canRead = canPermission(rbacSession, 'TAXONOMY', 'READ');
  const queryEnabled = !sessionLoading && canRead;
  const canCreate = canPermission(rbacSession, 'TAXONOMY', 'CREATE');
  const canUpdate = canPermission(rbacSession, 'TAXONOMY', 'UPDATE');
  const canDelete = canPermission(rbacSession, 'TAXONOMY', 'DELETE');
  const setHeaderActions = useSystemAdminHeaderSetActions();
  const qc = useQueryClient();
  const { push } = useToast();

  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [includeDisabled, setIncludeDisabled] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const [selected, setSelected] = useState<SelectedNode | null>(null);
  const [contentsPage, setContentsPage] = useState(0);
  const contentsSize = 20;
  const [searchText, setSearchText] = useState('');
  const [treeSearchBusy, setTreeSearchBusy] = useState(false);
  const [treeHeaderCompact, setTreeHeaderCompact] = useState(false);
  const treeHeaderRef = useRef<HTMLDivElement | null>(null);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createParentId, setCreateParentId] = useState<number | null>(null);
  const [createCode, setCreateCode] = useState('');
  const [createName, setCreateName] = useState('');

  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [gCode, setGCode] = useState('');
  const [gName, setGName] = useState('');
  const [gDesc, setGDesc] = useState('');
  const [gEnabled, setGEnabled] = useState(true);
  const [groupEditOpen, setGroupEditOpen] = useState(false);
  const [groupEditDraft, setGroupEditDraft] = useState<TaxonomyGroup | null>(null);

  const [nodePropsOpen, setNodePropsOpen] = useState(false);
  const [nodeEditDraft, setNodeEditDraft] = useState<SelectedNode | null>(null);

  const [mappingIncludeDescendants, setMappingIncludeDescendants] = useState(false);
  const [treeExpandBusy, setTreeExpandBusy] = useState(false);

  const groupsQuery = useQuery({
    queryKey: ['taxonomies', 'groups'],
    queryFn: () => fetchTaxonomyGroups(),
    enabled: queryEnabled,
    staleTime: 60_000,
  });
  const groups = useMemo(() => groupsQuery.data ?? [], [groupsQuery.data]);

  useEffect(() => {
    setHeaderActions(null);
    return () => setHeaderActions(null);
  }, [setHeaderActions]);

  useEffect(() => {
    const next = pickDefaultGroupId(selectedGroupId, groups);
    if (next != null) setSelectedGroupId(next);
  }, [groups, selectedGroupId]);

  useEffect(() => {
    setContentsPage(0);
  }, [mappingIncludeDescendants, selected?.id]);

  useEffect(() => {
    setSearchText('');
  }, [selectedGroupId]);

  useEffect(() => {
    const containerEl = treeHeaderRef.current;
    if (containerEl == null || typeof ResizeObserver === 'undefined') return;
    const recalc = () => {
      const containerWidth = containerEl.clientWidth;
      // 패널 실제 폭 기준으로만 판단해서 동작을 고정한다.
      setTreeHeaderCompact(containerWidth < 560);
    };
    const observer = new ResizeObserver(() => {
      recalc();
    });
    observer.observe(containerEl);
    recalc();
    return () => observer.disconnect();
  }, []);

  const rootQuery = useQuery({
    queryKey: ['taxonomies', 'root', selectedGroupId, includeDisabled],
    queryFn: () => {
      if (selectedGroupId == null) return Promise.resolve([] as TaxonomyTreeNode[]);
      return fetchTaxonomyRoot({ groupId: selectedGroupId, includeDisabled });
    },
    enabled: queryEnabled && selectedGroupId != null,
    staleTime: 30_000,
  });

  const rootNodes = useMemo(() => rootQuery.data ?? [], [rootQuery.data]);
  const groupIdForTree = selectedGroupId ?? 0;
  const selectedNodePathText = useMemo(
    () =>
      buildSelectedNodePathText({
        selected,
        rootNodes,
        selectedGroupId,
        expandedIds,
        getChildren: (parentId) =>
          qc.getQueryData<TaxonomyTreeNode[]>(['taxonomies', 'children', selectedGroupId, parentId, includeDisabled]),
      }),
    [expandedIds, includeDisabled, qc, rootNodes, selected, selectedGroupId],
  );

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const moveMut = useMutation({
    mutationFn: (p: { id: number; parentId: number | null; sortOrder: number }) =>
      moveTaxonomyNode({ groupId: groupIdForTree, id: p.id, parentId: p.parentId, sortOrder: p.sortOrder }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'root', selectedGroupId] });
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'children', selectedGroupId] });
    },
    onError: () => push({ title: '정렬 변경에 실패했습니다.', variant: 'destructive' }),
  });

  const deleteCheckQuery = useQuery({
    queryKey: ['taxonomies', 'delete-check', selectedGroupId, selected?.id],
    queryFn: () => {
      if (selectedGroupId == null || selected == null) {
        throw new Error('선택된 노드가 없습니다.');
      }
      return fetchTaxonomyNodeDeleteCheck({ groupId: selectedGroupId, id: selected.id });
    },
    enabled: queryEnabled && selectedGroupId != null && selected != null,
    staleTime: 5_000,
  });

  const contentsQuery = useQuery({
    queryKey: ['taxonomies', 'contents', selectedGroupId, selected?.id, contentsPage, mappingIncludeDescendants],
    queryFn: () =>
      safeFetchTaxonomyContents({
        selectedGroupId,
        selected,
        contentsPage,
        contentsSize,
        includeDescendants: mappingIncludeDescendants,
      }),
    enabled: queryEnabled && selectedGroupId != null && selected != null,
    staleTime: 5_000,
  });

  const normalizedCreateCode = useMemo(() => normalizeTaxonomyNodeCodeInput(createCode), [createCode]);
  const createCodeValid = isValidTaxonomyNodeCode(normalizedCreateCode);

  const draftNormalizedCode = useMemo(
    () => (nodeEditDraft == null ? '' : normalizeTaxonomyNodeCodeInput(nodeEditDraft.code)),
    [nodeEditDraft],
  );
  const draftCodeValid = nodeEditDraft != null && isValidTaxonomyNodeCode(draftNormalizedCode);
  const draftCodeFeedback =
    nodeEditDraft != null && draftNormalizedCode.length > 0 && !draftCodeValid ? TAXONOMY_NODE_CODE_INVALID_MSG : null;
  const canSaveNodeEdit =
    nodeEditDraft != null &&
    selectedGroupId != null &&
    nodeEditDraft.name.trim().length > 0 &&
    draftCodeValid;

  const createNameOk = createName.trim().length > 0;
  const createCodeFeedback =
    normalizedCreateCode.length > 0 && !createCodeValid ? TAXONOMY_NODE_CODE_INVALID_MSG : null;

  /** 코드는 1자 이상이면 생성 가능(형식은 제출 시 검증). 그룹·표시명 필수. */
  const canSubmitCreate =
    selectedGroupId != null && createNameOk && normalizedCreateCode.length >= 1;

  const createNodeMut = useMutation({
    mutationFn: createTaxonomyNode,
    onSuccess: async () => {
      push({ title: '분류를 생성했습니다.', variant: 'success' });
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'root', selectedGroupId] });
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'children', selectedGroupId] });
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : '분류 생성에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
    },
  });

  const updateNodeMut = useMutation({
    mutationFn: ({ id, body }: { id: number; body: TaxonomyNodeUpsert }) => updateTaxonomyNode(id, body),
    onSuccess: async () => {
      push({ title: '저장했습니다.', variant: 'success' });
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'root', selectedGroupId] });
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'children', selectedGroupId] });
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'contents', selectedGroupId] });
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : '저장에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
    },
  });

  const deleteNodeMut = useMutation({
    mutationFn: (p: { groupId: number; id: number; hard?: boolean }) => deleteTaxonomyNode(p),
    onSuccess: async () => {
      push({ title: '삭제 처리했습니다.', variant: 'success' });
      setSelected(null);
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'root', selectedGroupId] });
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'children', selectedGroupId] });
    },
    onError: () => push({ title: '삭제에 실패했습니다.', variant: 'destructive' }),
  });

  const createGroupMut = useMutation({
    mutationFn: (body: { code: string; name: string; description: string | null; enabled: boolean }) =>
      createTaxonomyGroup({
        code: body.code,
        name: body.name,
        description: body.description,
        enabled: body.enabled,
      }),
    onSuccess: async (created) => {
      push({ title: '분류 그룹을 만들었습니다.', variant: 'success' });
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'groups'] });
      setSelectedGroupId(created.id);
      setSelected(null);
      setExpandedIds(new Set());
      setContentsPage(0);
      setGroupModalOpen(false);
      setGCode('');
      setGName('');
      setGDesc('');
      setGEnabled(true);
    },
    onError: async (err: unknown) => {
      const msg = err instanceof Error ? err.message : '그룹 생성에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'groups'] });
    },
  });

  const updateGroupMut = useMutation({
    mutationFn: (p: {
      id: number;
      body: { code: string; name: string; description: string | null; enabled: boolean; sortOrder: number };
    }) => updateTaxonomyGroup(p.id, p.body),
    onSuccess: async (updated) => {
      push({ title: '그룹을 저장했습니다.', variant: 'success' });
      setGroupEditDraft(updated);
      await qc.invalidateQueries({ queryKey: ['taxonomies', 'groups'] });
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : '그룹 저장에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
    },
  });

  const deleteGroupMut = useMutation({
    mutationFn: (p: { id: number; hard: boolean }) => deleteTaxonomyGroup({ id: p.id, hard: p.hard }),
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : '그룹 삭제 처리에 실패했습니다.';
      push({ title: msg, variant: 'destructive' });
    },
  });

  const noTaxonomyGroups = groupsQuery.isSuccess && groups.length === 0;

  const groupOptions = useMemo(() => {
    return groups.map((g) => ({ value: String(g.id), label: groupLabel(g) }));
  }, [groups]);

  async function runTreeSearch() {
    const keyword = searchText.trim();
    if (selectedGroupId == null || keyword.length === 0) return;
    setTreeSearchBusy(true);
    try {
      const rows = await safeFetchTaxonomySearch({
        selectedGroupId,
        searchText: keyword,
        includeDisabled,
      });
      if (rows.length === 0) {
        push({ title: '검색 결과가 없습니다.', variant: 'warning' });
        return;
      }
      await expandAllTree();
      const first = rows[0];
      const ids = parseIdsCsv(first.pathIdsCsv);
      setExpandedIds((prev) => {
        const next = new Set(prev);
        for (const id of ids) next.add(id);
        return next;
      });
      setSelected({
        id: first.id,
        groupId: first.groupId,
        parentId: first.parentId,
        code: first.code,
        name: first.name,
        enabled: first.enabled,
        sortOrder: first.sortOrder ?? 0,
        childCount: first.childCount ?? 0,
        description: first.description ?? null,
      });
      setContentsPage(0);
    } catch {
      push({ title: '분류 검색에 실패했습니다.', variant: 'warning' });
    } finally {
      setTreeSearchBusy(false);
    }
  }

  function toggleExpand(id: number) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function expandAllTree() {
    if (selectedGroupId == null || rootNodes.length === 0) return;
    setTreeExpandBusy(true);
    try {
      const nextExpanded = new Set<number>();
      const queue: TaxonomyTreeNode[] = [];
      for (const root of rootNodes) {
        if (root.childCount > 0) {
          nextExpanded.add(root.id);
          queue.push(root);
        }
      }
      while (queue.length > 0) {
        const parent = queue.shift();
        if (!parent) break;
        const children = await fetchTaxonomyChildren({
          groupId: selectedGroupId,
          parentId: parent.id,
          includeDisabled,
        });
        qc.setQueryData(['taxonomies', 'children', selectedGroupId, parent.id, includeDisabled], children);
        for (const child of children) {
          if (child.childCount > 0) {
            nextExpanded.add(child.id);
            queue.push(child);
          }
        }
      }
      setExpandedIds(nextExpanded);
    } catch {
      push({ title: '전체 펼치기에 실패했습니다.', variant: 'warning' });
    } finally {
      setTreeExpandBusy(false);
    }
  }

  function collapseAllTree() {
    setExpandedIds(new Set());
  }

  function openCreateModal(parentId: number | null) {
    if (!canCreate) return;
    setCreateParentId(parentId);
    setCreateCode('');
    setCreateName('');
    setSelectedGroupId((prev) => prev ?? groups[0]?.id ?? null);
    setCreateModalOpen(true);
  }

  function openGroupModal() {
    if (!canCreate) return;
    setGCode('');
    setGName('');
    setGDesc('');
    setGEnabled(true);
    setGroupModalOpen(true);
  }

  function openGroupEditModal() {
    if (!canUpdate) return;
    if (selectedGroupId == null) return;
    const selectedGroup = groups.find((g) => g.id === selectedGroupId);
    if (!selectedGroup) return;
    setGroupEditDraft({ ...selectedGroup });
    setGroupEditOpen(true);
  }

  function submitGroupModal() {
    if (!canCreate) return;
    const code = normalizeTaxonomyGroupCodeInput(gCode);
    const name = gName.trim();
    if (!isValidTaxonomyGroupCode(code) || !name) return;
    const description = gDesc.trim().length > 0 ? gDesc.trim() : null;
    createGroupMut.mutate({ code, name, description, enabled: gEnabled });
  }

  async function onSaveGroupEdit() {
    if (!canUpdate) return;
    if (groupEditDraft == null) return;
    const code = normalizeTaxonomyGroupCodeInput(groupEditDraft.code);
    const name = groupEditDraft.name.trim();
    if (!isValidTaxonomyGroupCode(code) || name.length === 0) {
      push({ title: '그룹 코드/표시명을 확인하세요.', variant: 'warning' });
      return;
    }
    const description =
      groupEditDraft.description != null && groupEditDraft.description.trim().length > 0
        ? groupEditDraft.description.trim()
        : null;
    const updated = await updateGroupMut.mutateAsync({
      id: groupEditDraft.id,
      body: {
        code,
        name,
        description,
        enabled: groupEditDraft.enabled,
        sortOrder: Number.isFinite(groupEditDraft.sortOrder) ? groupEditDraft.sortOrder : 0,
      },
    });
    setGroupEditDraft(updated);
    setSelectedGroupId(updated.id);
  }

  async function onHardDeleteGroup() {
    if (!canDelete) return;
    if (groupEditDraft == null) return;
    const ok = await confirmAction(
      '이 그룹을 삭제하시겠습니까?\n(하위 분류/매핑이 없을 때만 삭제됩니다. 콘텐츠는 삭제되지 않습니다.)',
    );
    if (!ok) return;
    await deleteGroupMut.mutateAsync({ id: groupEditDraft.id, hard: true });
    push({ title: '그룹을 삭제했습니다.', variant: 'success' });
    setGroupEditOpen(false);
    setGroupEditDraft(null);
    if (selectedGroupId === groupEditDraft.id) {
      setSelectedGroupId(null);
      setSelected(null);
      setExpandedIds(new Set());
    }
    await qc.invalidateQueries({ queryKey: ['taxonomies', 'groups'] });
    await qc.invalidateQueries({ queryKey: ['taxonomies', 'root', selectedGroupId] });
    await qc.invalidateQueries({ queryKey: ['taxonomies', 'children', selectedGroupId] });
  }

  function openNodePropsEditor(node: TaxonomyTreeNode) {
    if (!canUpdate) return;
    const next: SelectedNode = {
      ...node,
      description: selected?.id === node.id ? (selected.description ?? null) : null,
    };
    setSelected(next);
    setNodeEditDraft({ ...next });
    setNodePropsOpen(true);
  }

  async function onSubmitCreate() {
    if (!canCreate) return;
    if (selectedGroupId == null) return;
    const code = normalizedCreateCode;
    const name = createName.trim();
    if (!code || !name || !canSubmitCreate) return;
    if (!isValidTaxonomyNodeCode(code)) {
      push({ title: TAXONOMY_NODE_CODE_INVALID_MSG, variant: 'warning' });
      return;
    }
    try {
      const check = await fetchTaxonomyNodeCodeAvailability({ groupId: selectedGroupId, code });
      if (check.duplicate) {
        push({ title: TAXONOMY_NODE_CODE_DUP_MSG, variant: 'warning' });
        return;
      }
    } catch {
      /* 프리체크 실패 시 생성 요청으로 위임(서버가 중복 검증) */
    }
    const created = await createNodeMut.mutateAsync({
      groupId: selectedGroupId,
      parentId: createParentId,
      code,
      name,
      enabled: true,
    });
    if (createParentId != null) {
      setExpandedIds((prev) => new Set(prev).add(createParentId));
    }
    setSelected({
      id: created.id,
      groupId: created.groupId,
      parentId: created.parentId,
      code: created.code,
      name: created.name,
      enabled: created.enabled,
      sortOrder: created.sortOrder ?? 0,
      childCount: created.childCount ?? 0,
      description: created.description ?? null,
    });
    setContentsPage(0);
    setCreateModalOpen(false);
  }

  async function onSaveNodeEdit() {
    if (!canUpdate) return;
    if (selectedGroupId == null || nodeEditDraft == null || !canSaveNodeEdit) return;
    const code = draftNormalizedCode;
    try {
      const check = await fetchTaxonomyNodeCodeAvailability({
        groupId: selectedGroupId,
        code,
        excludeNodeId: nodeEditDraft.id,
      });
      if (check.duplicate) {
        push({ title: TAXONOMY_NODE_CODE_DUP_MSG, variant: 'warning' });
        return;
      }
    } catch {
      /* 프리체크 실패 시 저장 요청으로 위임 */
    }
    await updateNodeMut.mutateAsync({
      id: nodeEditDraft.id,
      body: {
        code,
        name: nodeEditDraft.name,
        description: nodeEditDraft.description ?? null,
        enabled: nodeEditDraft.enabled,
        sortOrder: nodeEditDraft.sortOrder,
      },
    });
    setSelected({
      ...nodeEditDraft,
      code,
      name: nodeEditDraft.name.trim(),
      description: nodeEditDraft.description ?? null,
    });
    setNodeEditDraft(null);
    setNodePropsOpen(false);
  }

  async function onHardDeleteNodeFromEdit() {
    if (!canDelete) return;
    if (selectedGroupId == null || nodeEditDraft == null) return;
    const check = deleteCheckQuery.data ?? (await deleteCheckQuery.refetch()).data;
    const hardDelete = check?.canHardDelete === true;
    const ok = await confirmAction(
      '이 분류를 삭제하시겠습니까?',
    );
    if (!ok) return;
    await deleteNodeMut.mutateAsync({ groupId: selectedGroupId, id: nodeEditDraft.id, hard: hardDelete });
    setNodeEditDraft(null);
    setNodePropsOpen(false);
  }

  const canSubmitGroup =
    gName.trim().length > 0 && isValidTaxonomyGroupCode(normalizeTaxonomyGroupCodeInput(gCode));
  const gCodeLooksInvalid = gCode.length > 0 && !isValidTaxonomyGroupCode(normalizeTaxonomyGroupCodeInput(gCode));
  const editGroupCodeLooksInvalid =
    groupEditDraft != null &&
    groupEditDraft.code.length > 0 &&
    !isValidTaxonomyGroupCode(normalizeTaxonomyGroupCodeInput(groupEditDraft.code));
  const canSaveGroupEdit =
    groupEditDraft != null &&
    groupEditDraft.name.trim().length > 0 &&
    isValidTaxonomyGroupCode(normalizeTaxonomyGroupCodeInput(groupEditDraft.code));

  const deletePreviewForEdit =
    selected?.id === nodeEditDraft?.id && deleteCheckQuery.data
      ? {
          childCount: deleteCheckQuery.data.childCount,
          mappingCount: deleteCheckQuery.data.mappingCount,
        }
      : null;

  if (sessionLoading) {
    return <PermissionSessionLoading />;
  }

  if (!canRead) {
    return <PermissionDenied resource="TAXONOMY" message="조회 권한이 없습니다." />;
  }

  return (
    <div className="space-y-4">
      <CreateTaxonomyNodeModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        parentId={createParentId}
        code={createCode}
        name={createName}
        setCode={setCreateCode}
        setName={setCreateName}
        onSubmit={onSubmitCreate}
        canSubmit={canCreate && canSubmitCreate && !createNodeMut.isPending}
        codeFeedback={createCodeFeedback}
      />

      <CreateTaxonomyGroupModal
        open={groupModalOpen}
        onClose={() => setGroupModalOpen(false)}
        code={gCode}
        name={gName}
        description={gDesc}
        enabled={gEnabled}
        setCode={setGCode}
        setName={setGName}
        setDescription={setGDesc}
        setEnabled={setGEnabled}
        onSubmit={submitGroupModal}
        canSubmit={canCreate && canSubmitGroup && !createGroupMut.isPending}
        submitting={createGroupMut.isPending}
        codeInvalid={gCodeLooksInvalid}
      />

      <EditTaxonomyGroupModal
        open={groupEditOpen}
        onClose={() => {
          setGroupEditOpen(false);
          setGroupEditDraft(null);
        }}
        draft={groupEditDraft}
        setDraft={setGroupEditDraft}
        onSave={onSaveGroupEdit}
        canSave={canUpdate && canSaveGroupEdit && !updateGroupMut.isPending}
        saving={updateGroupMut.isPending}
        codeInvalid={editGroupCodeLooksInvalid}
        onHardDelete={onHardDeleteGroup}
        deleting={deleteGroupMut.isPending}
        canDelete={canDelete}
      />

      <EditTaxonomyNodeModal
        open={nodePropsOpen}
        onClose={() => {
          setNodePropsOpen(false);
          setNodeEditDraft(null);
        }}
        draft={nodeEditDraft}
        setDraft={setNodeEditDraft}
        onSave={onSaveNodeEdit}
        canSave={canUpdate && canSaveNodeEdit}
        saving={updateNodeMut.isPending}
        deleting={deleteNodeMut.isPending}
        canHardDelete={deleteCheckQuery.data?.canHardDelete ?? null}
        onHardDelete={onHardDeleteNodeFromEdit}
        codeFeedback={draftCodeFeedback}
        deletePreview={deletePreviewForEdit}
        canDelete={canDelete}
      />

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex min-h-[34rem] min-w-0 flex-col gap-3">
          <div className="flex min-h-14 flex-col justify-center rounded-lg border border-slate-500 bg-slate-900/90 px-3 py-2 shadow-sm lg:min-h-[6.75rem] xl:min-h-14">
            <div className="flex min-h-10 flex-wrap items-center gap-2">
              <span className="shrink-0 whitespace-nowrap text-sm font-medium text-slate-100">그룹</span>
              <Select
                className="h-9 min-w-0 flex-1 basis-56 rounded-md border border-slate-200 bg-white px-2 text-sm"
                value={selectedGroupId === null ? '' : String(selectedGroupId)}
                disabled={noTaxonomyGroups}
                onChange={(e) => {
                  const gid = safeNumber(e.target.value, 0);
                  setSelectedGroupId(gid > 0 ? gid : null);
                  setSelected(null);
                  setExpandedIds(new Set());
                }}
              >
                {groupOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
              <Button type="button" size="sm" className="shrink-0 whitespace-nowrap" onClick={openGroupModal} disabled={!canCreate}>
                <IconPlus className="mr-1 h-4 w-4" /> 그룹 추가
              </Button>
              <Button type="button" size="sm" variant="outline" className="shrink-0 whitespace-nowrap" disabled={selectedGroupId == null || !canUpdate} onClick={openGroupEditModal}>
                <IconPencil className="mr-1 h-4 w-4" /> 그룹 수정
              </Button>
              <label className="ml-1 inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-sm text-slate-100">
                <input
                  type="checkbox"
                  checked={includeDisabled}
                  onChange={(e) => {
                    setIncludeDisabled(e.target.checked);
                    setExpandedIds(new Set());
                    setSelected(null);
                  }}
                />
                <span>비활성 포함</span>
              </label>
            </div>
          </div>

          <Card className="min-h-[28rem] min-w-0 flex-1 border-blue-200 bg-blue-50/60 shadow-sm">
            <CardContent className="p-4">
              <div ref={treeHeaderRef} className="flex flex-wrap items-center gap-1.5 rounded-md bg-blue-100/70 px-3 py-2">
                <p className="order-1 shrink-0 text-sm font-semibold text-slate-800">
                  분류 트리
                </p>
                <div
                  className={cn(
                    'flex shrink-0 items-center gap-1.5',
                    treeHeaderCompact ? 'order-2 ml-auto' : 'order-3 ml-auto',
                  )}
                >
                  <p className="text-xs text-slate-500">
                    {rootQuery.data ? `${rootQuery.data.length.toLocaleString('ko-KR')}개(루트)` : ''}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0"
                    aria-label="전체 펼치기"
                    title="전체 펼치기"
                    disabled={rootQuery.isLoading || rootNodes.length === 0 || treeExpandBusy}
                    onClick={() => {
                      void expandAllTree();
                    }}
                  >
                    <IconChevronsDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0"
                    aria-label="전체 접기"
                    title="전체 접기"
                    disabled={expandedIds.size === 0 || treeExpandBusy}
                    onClick={collapseAllTree}
                  >
                    <IconChevronsUp className="h-4 w-4" />
                  </Button>
                </div>
                <div
                  className={cn(
                    'flex items-center gap-1.5',
                    treeHeaderCompact ? 'order-3 mt-2 w-full min-w-0' : 'order-2 ml-3 mt-0 min-w-0',
                  )}
                >
                  <div className="flex w-full min-w-0 flex-wrap items-center gap-1.5">
                    <div className="relative min-w-[8rem] flex-1">
                      <Input
                        className="h-8 w-full min-w-0 bg-white"
                        placeholder="분류 검색(코드/이름)"
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void runTreeSearch();
                          }
                        }}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 shrink-0 whitespace-nowrap px-2"
                      disabled={selectedGroupId == null || searchText.trim().length === 0 || treeSearchBusy || treeExpandBusy}
                      onClick={() => {
                        void runTreeSearch();
                      }}
                    >
                      <IconSearch className="mr-1 h-4 w-4" /> 검색
                    </Button>
                    <Button size="sm" className="h-8 shrink-0 whitespace-nowrap px-2" disabled={noTaxonomyGroups || !canCreate} onClick={() => openCreateModal(null)}>
                      <IconPlus className="mr-1 h-4 w-4" /> 추가
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 shrink-0 whitespace-nowrap px-2"
                      disabled={selected == null || noTaxonomyGroups || !canCreate}
                      onClick={() => openCreateModal(selected?.id ?? null)}
                    >
                      <IconPlus className="mr-1 h-4 w-4" /> 하위 추가
                    </Button>
                  </div>
                </div>
              </div>

              <div className="mt-3 rounded-lg border border-blue-200 bg-white p-2">
                {rootQuery.isLoading ? <div className="px-2 py-3 text-sm text-slate-500">불러오는 중…</div> : null}
                {!rootQuery.isLoading && rootNodes.length === 0 ? (
                  <div className="px-2 py-3 text-sm text-slate-500">루트 노드가 없습니다.</div>
                ) : null}
                {!rootQuery.isLoading && rootNodes.length > 0 ? (
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={async (event: DragEndEvent) => {
                      if (!canUpdate) return;
                      const { active, over } = event;
                      if (!over) return;
                      if (active.id === over.id) return;
                      const activeParentId = (active.data.current?.parentId as number | null | undefined) ?? null;
                      const overParentId = (over.data.current?.parentId as number | null | undefined) ?? null;
                      if (activeParentId !== overParentId) {
                        push({ title: '같은 레벨(같은 부모) 내에서만 순서를 변경할 수 있습니다.', variant: 'warning' });
                        return;
                      }
                      const ids =
                        activeParentId == null
                          ? rootNodes.map((n) => n.id)
                          : (qc.getQueryData<TaxonomyTreeNode[]>([
                              'taxonomies',
                              'children',
                              groupIdForTree,
                              activeParentId,
                              includeDisabled,
                            ]) ?? []
                            ).map((n) => n.id);
                      const from = ids.indexOf(active.id as number);
                      const to = ids.indexOf(over.id as number);
                      if (from < 0 || to < 0) return;
                      const nextIds = arrayMove(ids, from, to);
                      const movedId = active.id as number;
                      const newSort = nextIds.indexOf(movedId);
                      const ok = await confirmAction('이 순서로 이동하시겠습니까?\n확인 시 순서가 저장됩니다.');
                      if (!ok) return;
                      await moveMut.mutateAsync({ id: movedId, parentId: activeParentId, sortOrder: newSort });
                    }}
                  >
                    <SortableContext items={rootNodes.map((n) => n.id)} strategy={verticalListSortingStrategy}>
                      {rootNodes.map((n) => (
                        <TreeNodeRow
                          key={n.id}
                          node={n}
                          level={0}
                          groupId={groupIdForTree}
                          includeDisabled={includeDisabled}
                          expandedIds={expandedIds}
                          onToggleExpand={toggleExpand}
                          selectedId={selected?.id ?? null}
                          onSelect={(node) => {
                            setSelected({ ...node });
                            setContentsPage(0);
                          }}
                          onOpenNodeProps={canUpdate ? openNodePropsEditor : undefined}
                        />
                      ))}
                    </SortableContext>
                  </DndContext>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex min-h-[34rem] min-w-0 flex-col gap-3">
          <div className="flex min-h-14 items-center rounded-lg border border-slate-500 bg-slate-900/90 px-3 py-2 shadow-sm lg:min-h-[6.75rem] xl:min-h-14">
            <div className="flex min-h-10 min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="shrink-0 whitespace-nowrap text-sm font-medium text-slate-100">연결 콘텐츠</span>
              <span className="min-w-0 truncate text-xs text-slate-300" title={selectedNodePathText || undefined}>
                {selectedNodePathText ? selectedNodePathText : '분류 트리에서 분류를 선택하세요'}
              </span>
            </div>
          </div>

          <div className="min-h-[28rem] min-w-0 flex-1">
            <TaxonomyContentMappingPanel
              selectedGroupId={selectedGroupId}
              selectedNode={selected}
              selectedNodePath={selectedNodePathText}
              mappingIncludeDescendants={mappingIncludeDescendants}
              onMappingIncludeDescendantsChange={setMappingIncludeDescendants}
              linkedLoading={contentsQuery.isLoading}
              linkedTotal={contentsQuery.data?.total ?? 0}
              linkedItems={contentsQuery.data?.items ?? []}
              linkedPage={contentsPage}
              linkedPageSize={contentsSize}
              onLinkedPageChange={setContentsPage}
              onRefreshLinked={async () => {
                await contentsQuery.refetch();
              }}
              canManageMapping={canUpdate}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

