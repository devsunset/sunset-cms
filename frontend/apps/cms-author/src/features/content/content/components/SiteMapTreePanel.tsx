'use client';

import { useEffect, useMemo, useRef } from 'react';

import { type ContentsPageModel } from '@/features/content/content/hooks/useContentsPageModel';
import { normalizeDisplayPath } from '@/features/content/content/lib/model/ContentsPageShared';
import type { SiteNode } from '@/features/content/types/types/site-node';
import { IconChevronDown, IconChevronsDown, IconChevronsUp, IconChevronUp, IconPlus } from '@/shared/components/UiIcons';

import { DeleteControl, EditControl, EditDeleteMode, getEditDeleteMode, NodeActionButton, PlaceholderControl, RoleIcon, toggleAriaLabel } from './ContentsPageControls';

export type SiteMapTreePanelProps = Readonly<{
  visibleTree: ContentsPageModel['visibleTree'];
  siteNodes: ContentsPageModel['siteNodes'];
  selectedSiteNodeId: number | null;
  onSelectSiteNode: ContentsPageModel['onSelectSiteNode'];
  expandedNodeIds: ContentsPageModel['expandedNodeIds'];
  setExpandedNodeIds: ContentsPageModel['setExpandedNodeIds'];
  openCreateModal: ContentsPageModel['openCreateModal'];
  openEditModal: ContentsPageModel['openEditModal'];
  openDeleteNodeModal: ContentsPageModel['openDeleteNodeModal'];
  deleteSiteNode: ContentsPageModel['deleteSiteNode'];
  nodeDeleteCheckLoading: ContentsPageModel['nodeDeleteCheckLoading'];
  canManageLeafModule: ContentsPageModel['canManageLeafModule'];
  canCreateSiteNodes: ContentsPageModel['canCreateSiteNodes'];
  canUpdateSiteNodes: ContentsPageModel['canUpdateSiteNodes'];
  canDeleteSiteNodes: ContentsPageModel['canDeleteSiteNodes'];
  collapsed: boolean;
  onToggleCollapsed: () => void;
}>;

export function SiteMapTreeRow({
  node,
  depth,
  hasChildren,
  isSelected,
  isExpanded,
  expandedNodeIds,
  setExpandedNodeIds,
  onSelectSiteNode,
  openCreateModal,
  openEditModal,
  openDeleteNodeModal,
  deletePending,
  nodeDeleteCheckLoading,
  canManageLeafModule,
  canCreateSiteNodes,
  canUpdateSiteNodes,
  canDeleteSiteNodes,
  singleClickTimerRef,
}: Readonly<{
  node: SiteNode;
  depth: number;
  hasChildren: boolean;
  isSelected: boolean;
  isExpanded: boolean;
  expandedNodeIds: ReadonlySet<number>;
  setExpandedNodeIds: (next: ReadonlySet<number>) => void;
  onSelectSiteNode: (nodeId: number) => void;
  openCreateModal: (
    parentId: number | null,
    options?: { cmsFixed?: boolean },
  ) => void;
  openEditModal: (id: number) => void;
  openDeleteNodeModal: (nodeId: number) => Promise<void>;
  deletePending: boolean;
  nodeDeleteCheckLoading: boolean;
  canManageLeafModule: boolean;
  canCreateSiteNodes: boolean;
  canUpdateSiteNodes: boolean;
  canDeleteSiteNodes: boolean;
  singleClickTimerRef: React.MutableRefObject<ReturnType<
    typeof setTimeout
  > | null>;
}>) {
  const isRootHome =
    node.parentId == null &&
    (node.path === '' || node.path === '/' || node.path.trim() === '');
  const editDeleteMode = getEditDeleteMode({
    isRootHome,
    nodeRole: node.nodeRole,
    canManageLeafModule,
  });
  const editMode: EditDeleteMode = canUpdateSiteNodes
    ? editDeleteMode
    : 'hidden';
  const deleteMode: EditDeleteMode = canDeleteSiteNodes
    ? editDeleteMode
    : 'hidden';
  const displayPath = normalizeDisplayPath(node.path);

  const toggleExpanded = () => {
    if (!hasChildren) {
      return;
    }
    const next = new Set(expandedNodeIds);
    if (isExpanded) {
      next.delete(node.id);
    } else {
      next.add(node.id);
    }
    setExpandedNodeIds(next);
  };

  const toggleLabel = toggleAriaLabel({ hasChildren, isExpanded });

  return (
    <div
      className={[
        'flex min-h-9 flex-wrap items-center gap-1.5 px-2 py-0.5 text-xs transition',
        isSelected ? 'bg-accent' : 'bg-white hover:bg-slate-50/80',
      ].join(' ')}
    >
      <div
        style={{ paddingLeft: `${depth * 12}px` }}
        className="flex min-w-[11rem] flex-1 items-center justify-start gap-1.5"
      >
        <button
          type="button"
          aria-label={toggleLabel}
          className={[
            'flex h-6 w-6 shrink-0 items-center justify-center rounded',
            hasChildren ? 'hover:bg-slate-100' : 'cursor-default',
          ].join(' ')}
          disabled={!hasChildren}
          onClick={(e) => {
            e.stopPropagation();
            toggleExpanded();
          }}
        >
          {hasChildren ? (
            <svg
              className="h-3.5 w-3.5 text-slate-600"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              {isExpanded ? (
                <path
                  d="M6 15l6-6 6 6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : (
                <path
                  d="M9 18l6-6-6-6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </svg>
          ) : (
            <span className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          className={[
            'flex min-w-0 flex-1 items-center justify-start gap-1.5 rounded text-left',
            'hover:bg-slate-50/80',
          ].join(' ')}
          onClick={() => {
            if (singleClickTimerRef.current != null) {
              globalThis.clearTimeout(singleClickTimerRef.current);
            }
            singleClickTimerRef.current = globalThis.setTimeout(() => {
              toggleExpanded();
              singleClickTimerRef.current = null;
            }, 220);
          }}
          onDoubleClick={() => {
            if (singleClickTimerRef.current != null) {
              globalThis.clearTimeout(singleClickTimerRef.current);
              singleClickTimerRef.current = null;
            }
            onSelectSiteNode(node.id);
          }}
        >
          <RoleIcon role={node.nodeRole} />
          <div className="min-w-0 flex-1 space-y-0 py-0">
            <div
              className="truncate text-xs font-medium leading-snug text-slate-800"
              title={node.name}
            >
              {node.name}
            </div>
            <span
              className={[
                'mt-0.5 inline-flex min-w-0 max-w-full items-center rounded-lg px-1.5 py-0.5 text-[10px] font-medium leading-snug ring-1',
                isSelected
                  ? 'bg-accent text-foreground ring-foreground/30'
                  : 'bg-slate-100 text-slate-600 ring-slate-500/15',
              ].join(' ')}
              title={displayPath}
            >
              <span className="truncate">{displayPath}</span>
            </span>
          </div>
        </button>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-0.5">
        {canCreateSiteNodes ? (
          <NodeActionButton
            variant="default"
            label="콘텐츠 제작"
            icon={<IconPlus className="shrink-0" />}
            onClick={(e) => {
              e.stopPropagation();
              openCreateModal(node.id);
            }}
          />
        ) : (
          <PlaceholderControl />
        )}
        <EditControl
          mode={editMode}
          nodeId={node.id}
          openEditModal={openEditModal}
        />
        <DeleteControl
          mode={deleteMode}
          nodeId={node.id}
          deletePending={deletePending}
          nodeDeleteCheckLoading={nodeDeleteCheckLoading}
          openDeleteNodeModal={openDeleteNodeModal}
        />
      </div>
    </div>
  );
}

export function SiteMapTreePanel({
  visibleTree,
  siteNodes,
  selectedSiteNodeId,
  onSelectSiteNode,
  expandedNodeIds,
  setExpandedNodeIds,
  openCreateModal,
  openEditModal,
  openDeleteNodeModal,
  deleteSiteNode,
  nodeDeleteCheckLoading,
  canManageLeafModule,
  canCreateSiteNodes,
  canUpdateSiteNodes,
  canDeleteSiteNodes,
  collapsed,
  onToggleCollapsed,
}: SiteMapTreePanelProps) {
  const singleClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const nodeIdsWithChildren = useMemo(() => {
    const parents = new Set<number>();
    for (const n of siteNodes) {
      if (n.parentId != null) {
        parents.add(n.parentId);
      }
    }
    return parents;
  }, [siteNodes]);

  const allBranchesExpanded =
    nodeIdsWithChildren.size > 0 &&
    [...nodeIdsWithChildren].every((id) => expandedNodeIds.has(id));
  const hasAnyExpanded = expandedNodeIds.size > 0;

  const expandAllSiteMap = () => {
    if (nodeIdsWithChildren.size === 0) {
      return;
    }
    setExpandedNodeIds(new Set(nodeIdsWithChildren));
  };

  const collapseAllSiteMap = () => {
    setExpandedNodeIds(new Set());
  };

  useEffect(() => {
    // cleanup에서 ref.current를 직접 참조하면 경고가 발생할 수 있어, 현재 값을 로컬로 보관한다.
    const timerAtMount = singleClickTimerRef.current;
    return () => {
      const timer = timerAtMount;
      if (timer != null) {
        globalThis.clearTimeout(timer);
      }
    };
  }, []);

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <div
        className={[
          'flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-3 py-2 text-foreground',
          collapsed ? 'border-b-0' : '',
        ].join(' ')}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h2 className="shrink-0 text-sm font-semibold tracking-tight text-foreground">
            사이트 구조
          </h2>
          <span className="hidden whitespace-nowrap text-xs text-muted-foreground md:inline">
            - 항목을 더블 클릭하면 해당 경로 하위의 콘텐츠가 조회 됩니다.
          </span>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <div className="inline-flex shrink-0 items-stretch gap-0 overflow-hidden rounded-md border border-border bg-card">
            <button
              type="button"
              className="inline-flex size-7 items-center justify-center text-muted-foreground transition hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
              title="모두 펼치기"
              aria-label="사이트 구조 모두 펼치기"
              disabled={
                collapsed ||
                nodeIdsWithChildren.size === 0 ||
                allBranchesExpanded
              }
              onClick={expandAllSiteMap}
            >
              <IconChevronsDown className="h-3 w-3" />
            </button>
            <span
              className="w-px shrink-0 self-stretch bg-border"
              aria-hidden
            />
            <button
              type="button"
              className="inline-flex size-7 items-center justify-center text-muted-foreground transition hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
              title="모두 접기"
              aria-label="사이트 구조 모두 접기"
              disabled={collapsed || !hasAnyExpanded}
              onClick={collapseAllSiteMap}
            >
              <IconChevronsUp className="h-3 w-3" />
            </button>
          </div>

          <button
            type="button"
            className={[
              'inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground',
              'transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
            ].join(' ')}
            aria-label={collapsed ? '사이트 구조 펼치기' : '사이트 구조 접기'}
            title={collapsed ? '사이트 구조 펼치기' : '사이트 구조 접기'}
            onClick={onToggleCollapsed}
          >
            {collapsed ? (
              <IconChevronDown className="h-3.5 w-3.5" />
            ) : (
              <IconChevronUp className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {collapsed ? null : (
        <div className="bg-card p-3">
          <div className="overflow-hidden rounded-md border border-border">
            <div className="divide-y divide-border">
              {visibleTree.length === 0 ? (
                <div className="px-2 py-3 text-xs text-muted-foreground">
                  표시할 노드가 없습니다.
                </div>
              ) : (
                visibleTree.map(({ node, depth, hasChildren }) => {
                  return (
                    <SiteMapTreeRow
                      key={node.id}
                      node={node}
                      depth={depth}
                      hasChildren={hasChildren}
                      isSelected={selectedSiteNodeId === node.id}
                      isExpanded={expandedNodeIds.has(node.id)}
                      expandedNodeIds={expandedNodeIds}
                      setExpandedNodeIds={setExpandedNodeIds}
                      onSelectSiteNode={onSelectSiteNode}
                      openCreateModal={openCreateModal}
                      openEditModal={openEditModal}
                      openDeleteNodeModal={openDeleteNodeModal}
                      deletePending={deleteSiteNode.isPending}
                      nodeDeleteCheckLoading={nodeDeleteCheckLoading}
                      canManageLeafModule={canManageLeafModule}
                      canCreateSiteNodes={canCreateSiteNodes}
                      canUpdateSiteNodes={canUpdateSiteNodes}
                      canDeleteSiteNodes={canDeleteSiteNodes}
                      singleClickTimerRef={singleClickTimerRef}
                    />
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
