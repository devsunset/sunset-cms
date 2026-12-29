'use client';

import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { fetchTaxonomyChildren, fetchTaxonomyGroups, fetchTaxonomyRoot } from '@/features/content/taxonomy/services/content-taxonomies';
import { fetchContentTaxonomyMappings, putContentTaxonomyMappings } from '@/features/content/taxonomy/services/content-taxonomy-mapping';
import type { TaxonomyGroup, TaxonomyTreeNode } from '@/features/content/taxonomy/types';
import { ModalShell } from '@/shared/components/ModalShell';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconChevronDown, IconChevronRight, IconSave, IconX } from '@/shared/components/ui-icons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { Button, cn } from '@sunset/ui';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';

function groupLabel(g: TaxonomyGroup) {
  return `${g.name} (${g.code})`;
}

function toggleSet(prev: ReadonlySet<number>, id: number): Set<number> {
  const next = new Set(prev);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

function getExpandedSetByGroupId(
  map: ReadonlyMap<number, Set<number>>,
  groupId: number,
): Set<number> {
  return map.get(groupId) ?? new Set<number>();
}

function TreePickRow(props: Readonly<{
  groupId: number;
  node: TaxonomyTreeNode;
  level: number;
  expandedIds: ReadonlySet<number>;
  onToggleExpand: (id: number) => void;
  selectedIds: ReadonlySet<number>;
  onToggleSelect: (id: number) => void;
}>) {
  const isExpanded = props.expandedIds.has(props.node.id);
  const canExpand = props.node.childCount > 0;

  const childrenQuery = useQuery({
    queryKey: ['taxonomies', 'children', 'picker', props.groupId, props.node.id],
    queryFn: () => fetchTaxonomyChildren({ groupId: props.groupId, parentId: props.node.id }),
    enabled: isExpanded && canExpand,
    staleTime: 30_000,
  });

  const children = childrenQuery.data ?? [];
  const paddingLeft = (props.level + 1) * 14 + 28;

  let childrenBody: ReactNode = null;
  if (isExpanded) {
    if (childrenQuery.isLoading) {
      childrenBody = (
        <div className="px-2 py-1 text-xs text-slate-500" style={{ paddingLeft }}>
          불러오는 중…
        </div>
      );
    } else if (children.length > 0) {
      childrenBody = children.map((ch) => (
        <TreePickRow
          key={ch.id}
          groupId={props.groupId}
          node={ch}
          level={props.level + 1}
          expandedIds={props.expandedIds}
          onToggleExpand={props.onToggleExpand}
          selectedIds={props.selectedIds}
          onToggleSelect={props.onToggleSelect}
        />
      ));
    }
  }

  return (
    <div className="min-w-0">
      <div
        className={cn(
          'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-slate-50',
          props.node.enabled ? 'text-slate-900' : 'text-slate-400',
        )}
      >
        <span style={{ width: props.level * 14 }} aria-hidden />
        <span className="shrink-0">
          {canExpand ? (
            <button
              type="button"
              aria-label={isExpanded ? '접기' : '펼치기'}
              className="rounded p-0.5 hover:bg-slate-200/60"
              onClick={() => props.onToggleExpand(props.node.id)}
            >
              {isExpanded ? <IconChevronDown className="h-4 w-4" /> : <IconChevronRight className="h-4 w-4" />}
            </button>
          ) : (
            <span className="inline-block h-4 w-4" aria-hidden />
          )}
        </span>

        <label className="flex min-w-0 flex-1 items-center gap-2">
          <input
            type="checkbox"
            checked={props.selectedIds.has(props.node.id)}
            onChange={() => props.onToggleSelect(props.node.id)}
          />
          <span className="min-w-0 flex-1 truncate" title={props.node.name}>{props.node.name}</span>
          <span className="shrink-0 text-xs tabular-nums text-slate-400">{props.node.childCount}</span>
        </label>
      </div>

      {isExpanded && childrenBody ? <div className="mt-0.5">{childrenBody}</div> : null}
    </div>
  );
}

export function ContentTaxonomyMappingSection(props: Readonly<{ contentId?: number | null }>) {
  const qc = useQueryClient();
  const { push } = useToast();
  const contentId = props.contentId ?? null;
  const [open, setOpen] = useState(false);

  const groupsQuery = useQuery({
    queryKey: ['taxonomies', 'groups'],
    queryFn: () => fetchTaxonomyGroups(),
    staleTime: 60_000,
  });
  const groups = useMemo(() => groupsQuery.data ?? [], [groupsQuery.data]);

  const mappingsQuery = useQuery({
    queryKey: ['content', 'taxonomies', contentId],
    queryFn: () => {
      if (contentId == null || contentId <= 0) {
        return Promise.resolve([]);
      }
      return fetchContentTaxonomyMappings(contentId);
    },
    enabled: contentId != null && contentId > 0,
    staleTime: 10_000,
  });

  const initialSelectedIds = useMemo(() => {
    const rows = mappingsQuery.data ?? [];
    return new Set(rows.map((r) => r.taxonomyId));
  }, [mappingsQuery.data]);

  const [draftSelectedIds, setDraftSelectedIds] = useState<Set<number>>(new Set());
  const [expandedIdsByGroup, setExpandedIdsByGroup] = useState<Map<number, Set<number>>>(new Map());

  const rootByGroupQueries = useQueries({
    queries: groups.map((g) => ({
      queryKey: ['taxonomies', 'root', 'picker', g.id],
      queryFn: () => fetchTaxonomyRoot({ groupId: g.id }),
      enabled: open,
      staleTime: 30_000,
    })),
  });

  const putMut = useMutation({
    mutationFn: (taxonomyIds: number[]) => {
      if (contentId == null || contentId <= 0) {
        return Promise.reject(new Error('콘텐츠 ID가 올바르지 않습니다.'));
      }
      return putContentTaxonomyMappings(contentId, taxonomyIds);
    },
    onSuccess: async () => {
      push({ title: '콘텐츠 분류를 저장했습니다.', variant: 'success' });
      await qc.invalidateQueries({ queryKey: ['content', 'taxonomies', contentId] });
      setOpen(false);
    },
    onError: (e) => {
      push({
        title: '콘텐츠 분류 저장 실패',
        description: e instanceof Error ? e.message : '요청 실패',
        variant: 'destructive',
      });
    },
  });

  const totalSelectedCount = (mappingsQuery.data ?? []).length;

  const openEditor = () => {
    if (contentId == null || contentId <= 0) {
      push({ title: '콘텐츠 생성 후 분류를 지정할 수 있습니다.', variant: 'warning' });
      return;
    }
    setDraftSelectedIds(new Set(initialSelectedIds));
    setExpandedIdsByGroup(new Map());
    setOpen(true);
  };

  const onSave = async () => {
    if (contentId == null || contentId <= 0) return;
    if (!(await confirmAction('콘텐츠 분류를 저장하시겠습니까?\n(콘텐츠는 삭제되지 않습니다.)'))) {
      return;
    }
    await putMut.mutateAsync(Array.from(draftSelectedIds.values()));
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">콘텐츠 분류</p>
          <p className="mt-1 text-xs text-slate-600">그룹별 택소노미를 다중 선택해 콘텐츠를 묶습니다.</p>
          {groups.length > 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              현재 선택: {totalSelectedCount.toLocaleString('ko-KR')}개
            </p>
          ) : null}
        </div>
        <Button type="button" size="sm" variant="outline" onClick={openEditor}>
          설정
        </Button>
      </div>

      <ModalShell open={open} onClose={() => setOpen(false)} ariaLabelledBy="content-taxonomy-mapping-title" innerClassName="w-full max-w-3xl">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 id="content-taxonomy-mapping-title" className="text-base font-semibold text-slate-900">
                콘텐츠 분류 설정
              </h3>
              <p className="mt-1 text-xs text-slate-500">그룹별로 분류를 선택한 뒤 저장하세요.</p>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
                <IconX className="mr-1" /> 닫기
              </Button>
              <Button type="button" size="sm" disabled={putMut.isPending} onClick={onSave}>
                <IconSave className="mr-1" /> 저장
              </Button>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {groups.length === 0 ? (
              <p className="text-sm text-slate-500">택소노미 그룹이 없습니다. 먼저 “콘텐츠 분류 관리”에서 그룹/노드를 생성하세요.</p>
            ) : null}

            {groups.map((g, idx) => {
              const rootQuery = rootByGroupQueries.find((_query, queryIdx) => queryIdx === idx);
              const rootNodes = rootQuery?.data ?? [];
              const expandedIds = getExpandedSetByGroupId(expandedIdsByGroup, g.id);
              const toggleExpand = (id: number) => {
                setExpandedIdsByGroup((prev) => {
                  const next = new Map(prev);
                  next.set(g.id, toggleSet(getExpandedSetByGroupId(prev, g.id), id));
                  return next;
                });
              };
              const toggleSelect = (id: number) => {
                setDraftSelectedIds((prev) => toggleSet(prev, id));
              };

              let rootBody: ReactNode = null;
              if (rootQuery?.isLoading) {
                rootBody = <p className="text-xs text-slate-500">불러오는 중…</p>;
              } else if (rootNodes.length === 0) {
                rootBody = <p className="text-xs text-slate-500">루트 노드가 없습니다.</p>;
              } else {
                rootBody = rootNodes.map((n) => (
                  <TreePickRow
                    key={n.id}
                    groupId={g.id}
                    node={n}
                    level={0}
                    expandedIds={expandedIds}
                    onToggleExpand={toggleExpand}
                    selectedIds={draftSelectedIds}
                    onToggleSelect={toggleSelect}
                  />
                ));
              }
              return (
                <section key={g.id} className="rounded-xl border border-slate-200 bg-slate-50/40 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-800">{groupLabel(g)}</p>
                    <p className="text-xs text-slate-500">
                      선택 {draftSelectedIds.size.toLocaleString('ko-KR')}개
                    </p>
                  </div>
                  <div className="mt-2 space-y-1">
                    {rootBody}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </ModalShell>
    </div>
  );
}

