'use client';


import { IconChevronDown, IconChevronRight, IconPencil } from '@/shared/components/ui-icons';

import { fetchTaxonomyChildren } from '../services/content-taxonomies';
import type { TaxonomyTreeNode } from '../types';

import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Button, cn } from '@sunset/ui';
import { useQuery } from '@tanstack/react-query';

export function renderTreeChildSection(props: Readonly<{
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

export function TreeNodeRow(props: Readonly<{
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
          'flex w-full items-center gap-1 rounded-md border border-foreground/40 px-1.5 py-1 text-left text-sm transition-colors',
          props.selectedId === node.id ? 'border-slate-200 bg-white shadow-sm' : 'hover:border-slate-200/80 hover:bg-white/70',
          node.enabled ? 'text-slate-900' : 'text-slate-400',
        )}
      >
        <span className="flex shrink-0 items-center" aria-hidden>
          {Array.from({ length: Math.max(0, level - 1) }).map((_, idx) => (
            <span key={`guide-${node.id}-${idx}`} className="relative h-5 w-4">
              <span className="absolute left-2 top-0 h-5 w-px bg-border" />
            </span>
          ))}
          {level > 0 ? (
            <span className="relative h-5 w-4">
              <span className="absolute left-2 top-0 h-2.5 w-px bg-border" />
              <span className="absolute left-2 top-2.5 h-px w-3 bg-border" />
              <span className="absolute left-[13px] top-2 h-1.5 w-1.5 rounded-full bg-primary" />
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
        <div className="mt-0.5 ml-1 border-l-2 border-foreground/40 pl-2">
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
