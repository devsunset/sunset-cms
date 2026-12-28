'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import { useSystemAdminHeaderSetActions } from '@/features/admin-layout/context/SystemAdminHeaderActionsContext';
import {
  type ContentsPageModel,
  useContentsPageModel,
} from '@/features/content/content/hooks/useContentsPageModel';
import {
  SERVICE_STATUS_LABELS,
  WORKFLOW_STATUS_SELECT_KEYS,
  workflowStatusLabel,
} from '@/features/content/content/lib/content-status';
import {
  CONTENT_PAGE_SIZE_OPTIONS,
  normalizeDisplayPath,
} from '@/features/content/content/model/contents-page-shared';
import { DeployWizardModal } from '@/features/content/deploy/components/DeployWizardModal';
import {
  isDeployCancelApprovalInProgress,
  isDeployPublishApprovalInProgress,
} from '@/features/content/deploy/lib/deploy-approval-policy';
import { ensureApprovalLineForDeploy } from '@/features/content/deploy/lib/ensure-approval-line-for-deploy';
import { DEPLOY_QUEUE_STATUS_OPTIONS } from '@/features/content/deploy/types';
import type { SiteNode } from '@/features/content/types/SiteNode';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import {
  DatetimeLocalField,
  FILTER_CONTROL_CLASS,
  SelectField,
  TextField as FilterTextField,
} from '@/shared/components/FilterControls';
import {
  PaginationNumberBar,
  SystemGridToolbar,
} from '@/shared/components/ListPaging';
import { SystemDataTable } from '@/shared/components/SystemDataTable';
import { useToast } from '@/shared/components/toast/ToastProvider';
import {
  IconChevronDown,
  IconChevronsDown,
  IconChevronsUp,
  IconChevronUp,
  IconCopy,
  IconPencil,
  IconPlus,
  IconRotateCcw,
  IconSave,
  IconSearch,
  IconTrash,
  IconX,
} from '@/shared/components/ui-icons';

import { SiteNodeDeleteModal } from './site-node-delete-modal';
import { SiteNodeFormModal } from './site-node-form-modal';

import { Button, cn, Input } from '@sunset/ui';
import { useQueryClient } from '@tanstack/react-query';

const CONTENTS_PAGE_COLLAPSED_KEY = 'cms-contents-page-collapsed';

function toggleSelectedId(prev: readonly number[], id: number): number[] {
  return prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
}

function buildSelectionColumn(params: {
  contents: ReadonlyArray<{ id: number }>;
  selectedIds: readonly number[];
  onToggleAll: () => void;
  onToggleOne: (id: number) => void;
}) {
  return {
    id: 'select',
    meta: { align: 'center' },
    minSize: 32,
    header: () => {
      const allSelected =
        params.contents.length > 0 &&
        params.selectedIds.length === params.contents.length;
      return (
        <input
          type="checkbox"
          aria-label="전체 선택"
          checked={allSelected}
          onChange={params.onToggleAll}
          className="mx-auto block"
        />
      );
    },
    enableSorting: false,
    size: 32,
    maxSize: 32,
    cell: (ctx: any) => {
      const id = ctx.row.original.id as number;
      const checked = params.selectedIds.includes(id);
      return (
        <input
          type="checkbox"
          aria-label={`선택 ${id}`}
          checked={checked}
          onChange={() => params.onToggleOne(id)}
          className="mx-auto block"
        />
      );
    },
  };
}

function SelectedNodeSummary({
  selectedNode,
  selectedNodePath,
}: Readonly<{ selectedNode: SiteNode | null; selectedNodePath: string }>) {
  const pathText =
    selectedNode == null
      ? 'Home /'
      : `${selectedNode.name} ${selectedNodePath}`.trim();
  return (
    <div className="flex min-w-0 flex-1 flex-nowrap items-center gap-2">
      <span className="inline-flex shrink-0 items-center rounded-full bg-white/15 px-2 py-0.5 text-xs font-medium text-white ring-1 ring-white/25">
        선택 노드
      </span>
      <span
        className="inline-flex min-w-0 max-w-full items-center rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-white/90 ring-1 ring-white/20"
        title={pathText}
      >
        <span className="truncate">{pathText}</span>
      </span>
    </div>
  );
}

function RoleIcon({ role }: Readonly<{ role: string }>) {
  const wrap = 'flex h-6 w-6 shrink-0 items-center justify-center rounded-md';
  if (role === 'FOLDER') {
    return (
      <span
        className={`${wrap} bg-slate-100 text-slate-600 ring-1 ring-slate-200/80`}
        aria-hidden
      >
        <svg
          className="h-3.5 w-3.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M3 7a2 2 0 0 1 2-2h5l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
        </svg>
      </span>
    );
  }
  if (role === 'LEAF_MODULE') {
    return (
      <span
        className={`${wrap} bg-amber-100 text-amber-900 ring-1 ring-amber-400/50`}
        title="개발 콘텐츠"
        aria-hidden
      >
        <svg
          className="h-3.5 w-3.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
        </svg>
      </span>
    );
  }
  return (
    <span
      className={`${wrap} bg-emerald-50 text-emerald-800 ring-1 ring-emerald-300/60`}
      aria-hidden
    >
      <svg
        className="h-3.5 w-3.5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z" />
        <path d="M14 2v6h6" />
      </svg>
    </span>
  );
}

type SiteMapTreePanelProps = Readonly<{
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

type EditDeleteMode = 'enabled' | 'disabled' | 'hidden';

function getEditDeleteMode(params: {
  isRootHome: boolean;
  nodeRole: string;
  canManageLeafModule: boolean;
}): EditDeleteMode {
  if (params.isRootHome) {
    return 'hidden';
  }
  const isLeafModuleLocked =
    params.nodeRole === 'LEAF_MODULE' && !params.canManageLeafModule;
  return isLeafModuleLocked ? 'disabled' : 'enabled';
}

function PlaceholderControl() {
  return (
    <span
      className="inline-flex h-7 min-w-[3.75rem] shrink-0 items-center px-2"
      aria-hidden
    />
  );
}

function toggleAriaLabel(params: {
  hasChildren: boolean;
  isExpanded: boolean;
}): string {
  if (!params.hasChildren) {
    return '하위 없음';
  }
  return params.isExpanded ? '접기' : '펼치기';
}

function NodeActionButton({
  label,
  title,
  disabled,
  variant,
  icon,
  onClick,
}: Readonly<{
  label: string;
  title?: string;
  disabled?: boolean;
  variant: 'default' | 'outline' | 'destructive';
  icon: React.ReactNode;
  onClick: (e: React.MouseEvent) => void;
}>) {
  const disabledClassName = disabled
    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 hover:bg-slate-100 hover:text-slate-400'
    : '';
  return (
    <Button
      variant={variant}
      size="sm"
      className={`h-7 min-w-[3.75rem] gap-1 px-2 py-0 text-xs [&_svg]:size-3 ${disabledClassName}`.trim()}
      title={title}
      disabled={disabled}
      onClick={onClick}
    >
      {icon}
      {label}
    </Button>
  );
}

function EditControl(
  params: Readonly<{
    mode: EditDeleteMode;
    nodeId: number;
    openEditModal: (id: number) => void;
  }>,
) {
  if (params.mode === 'hidden') {
    return <PlaceholderControl />;
  }
  const disabled = params.mode === 'disabled';
  return (
    <NodeActionButton
      variant="outline"
      label="편집"
      title={
        disabled ? '개발 콘텐츠는 SUPER_ADMIN만 편집할 수 있습니다.' : undefined
      }
      disabled={disabled}
      icon={<IconPencil className="shrink-0" />}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) {
          params.openEditModal(params.nodeId);
        }
      }}
    />
  );
}

function DeleteControl(
  params: Readonly<{
    mode: EditDeleteMode;
    nodeId: number;
    deletePending: boolean;
    nodeDeleteCheckLoading: boolean;
    openDeleteNodeModal: (nodeId: number) => Promise<void>;
  }>,
) {
  if (params.mode === 'hidden') {
    return <PlaceholderControl />;
  }
  const disabledByRole = params.mode === 'disabled';
  const disabledByLoading =
    params.mode === 'enabled' &&
    (params.deletePending || params.nodeDeleteCheckLoading);
  const disabled = disabledByRole || disabledByLoading;
  const title = disabledByRole
    ? '개발 콘텐츠는 SUPER_ADMIN만 삭제할 수 있습니다.'
    : undefined;
  const variant = params.mode === 'enabled' ? 'destructive' : 'outline';
  return (
    <NodeActionButton
      variant={variant}
      label="삭제"
      title={title}
      disabled={disabled}
      icon={<IconTrash className="shrink-0" />}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabledByRole && params.mode === 'enabled') {
          void params.openDeleteNodeModal(params.nodeId);
        }
      }}
    />
  );
}

function SiteMapTreeRow({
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
        'flex min-h-9 items-center gap-1.5 px-2 py-0.5 text-xs transition',
        isSelected ? 'bg-blue-50/60' : 'bg-white hover:bg-slate-50/80',
      ].join(' ')}
    >
      <div
        style={{ paddingLeft: `${depth * 12}px` }}
        className="flex min-w-0 flex-1 items-center justify-start gap-1.5"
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
              className="break-keep text-xs font-medium leading-snug text-slate-800 [overflow-wrap:anywhere]"
              title={node.name}
            >
              {node.name}
            </div>
            <span
              className={[
                'mt-0.5 inline-flex min-w-0 max-w-full items-center rounded-lg px-1.5 py-0.5 text-[10px] font-medium leading-snug ring-1',
                isSelected
                  ? 'bg-blue-100 text-blue-800 ring-blue-600/20'
                  : 'bg-slate-100 text-slate-600 ring-slate-500/15',
              ].join(' ')}
              title={displayPath}
            >
              <span className="break-all">{displayPath}</span>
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

function SiteMapTreePanel({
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
    <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-md">
      <div
        className={[
          'flex min-w-0 flex-wrap items-center justify-between gap-2 bg-[#2c3e50] px-3 py-2 text-white',
          collapsed ? 'rounded-xl' : 'rounded-t-xl',
        ].join(' ')}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h2 className="shrink-0 text-sm font-semibold tracking-tight text-white">
            사이트 구조
          </h2>
          <span className="hidden whitespace-nowrap text-xs text-white/85 md:inline">
            - 항목을 더블 클릭하면 해당 경로 하위의 콘텐츠가 조회 됩니다.
          </span>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <div className="inline-flex shrink-0 items-stretch gap-0 overflow-hidden rounded-md border border-white/20 bg-white/10">
            <button
              type="button"
              className="inline-flex size-7 items-center justify-center text-white/90 transition hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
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
              className="w-px shrink-0 self-stretch bg-white/20"
              aria-hidden
            />
            <button
              type="button"
              className="inline-flex size-7 items-center justify-center text-white/90 transition hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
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
              'inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-white/20 bg-white/10 text-white',
              'transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50',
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
        <div className="rounded-b-xl bg-white p-3">
          <div className="overflow-hidden rounded-md border border-slate-100">
            <div className="divide-y divide-slate-100">
              {visibleTree.length === 0 ? (
                <div className="px-2 py-3 text-xs text-slate-500">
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

function ContentsPageView(props: Readonly<ContentsPageModel>) {
  const {
    page,
    pageSize,
    selectedSiteNodeId,
    effectiveSiteNodeId,
    onSelectSiteNode,
    setPage,
    nodeModalOpen,
    setNodeModalOpen,
    nodeForm,
    setNodeForm,
    isCmsCreateFixedMode,
    expandedNodeIds,
    setExpandedNodeIds,
    nodeDeleteModalOpen,
    nodeDeleteCheckLoading,
    nodeDeleteConfirmText,
    setNodeDeleteConfirmText,
    nodeDeleteContext,
    siteNodes,
    isLoading,
    listError,
    refetchContents,
    contents,
    total,
    totalPages,
    allowedBindingTypes,
    appScreenBindingOptions,
    appScreenBindingRefTrimmed,
    showLegacyUnknownAppScreen,
    showKnownAppScreenNotInSelect,
    selectedNode,
    selectedNodePath,
    getContentRowId,
    visibleTree,
    createSiteNode,
    updateSiteNode,
    deleteSiteNode,
    contentColumns,
    contentSorting,
    setContentSorting,
    openCreateModal,
    openEditModal,
    saveNode,
    openDeleteNodeModal,
    closeDeleteNodeModal,
    runDeleteNode,
    onPageSizeChange,
    includeDescendantsText,
    nodeModalTitle,
    nodeFieldClassName,
    slugFieldClassName,
    editingNodeDescendantsCount,
    canManageLeafModule,
    editingNodeId,
    canCreateSiteNodes,
    canUpdateSiteNodes,
    canDeleteSiteNodes,
    canCreateContentFlow,
    latestDeployReqByContentId,
    filtersExpanded,
    setFiltersExpanded,
    draftFilters,
    setDraftFilters,
    applySearch,
    resetSearch,
  } = props;
  const router = useRouter();
  const queryClient = useQueryClient();
  const { push: toast } = useToast();
  const [selectedContentIds, setSelectedContentIds] = useState<number[]>([]);
  const [deployModalOpen, setDeployModalOpen] = useState(false);
  const [deployWizardContentIds, setDeployWizardContentIds] = useState<
    number[]
  >([]);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelTargetIds, setCancelTargetIds] = useState<number[]>([]);
  const [collapsed, setCollapsed] = useState(false);
  const setHeaderActions = useSystemAdminHeaderSetActions();
  const { session: rbacSession } = useRbacSession();
  const canRequestDeploy = canPermission(rbacSession, 'CONTENT', 'UPDATE');

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(CONTENTS_PAGE_COLLAPSED_KEY) === '1');
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CONTENTS_PAGE_COLLAPSED_KEY, collapsed ? '1' : '0');
    } catch {
      // ignore
    }
  }, [collapsed]);

  useEffect(() => {
    // 사이트맵 접기/펼치기는 패널 내부에서만 제어한다.
    setHeaderActions(null);
    return () => setHeaderActions(null);
  }, [setHeaderActions]);

  const selectedContents = useMemo(() => {
    if (selectedContentIds.length === 0) return [];
    const byId = new Map(contents.map((c) => [c.id, c]));
    return selectedContentIds
      .map((id) => byId.get(id))
      .filter((c): c is (typeof contents)[number] => c != null);
  }, [contents, selectedContentIds]);
  const hasSingleSelectedContent = selectedContents.length === 1;

  const publishedSelectedIds = useMemo(() => {
    return selectedContents
      .filter((c) => (c.serviceStatus ?? '').trim() === 'PUBLISHED')
      .map((c) => c.id);
  }, [selectedContents]);

  /** 스튜디오 `computeDeployApprovalPolicy.saveBlocked` 와 동일: 즉시/예약 발행 결재 진행 중이면 추가 발행신청 제외 */
  const deployTargetIds = useMemo(() => {
    return selectedContentIds.filter((id) => {
      const req = latestDeployReqByContentId.get(id) ?? null;
      return !isDeployPublishApprovalInProgress(req);
    });
  }, [latestDeployReqByContentId, selectedContentIds]);

  /** 발행 취소/예약 취소 결재 진행 중이면 추가 발행취소 제외 */
  const cancelTargetEligibleIds = useMemo(() => {
    return publishedSelectedIds.filter((id) => {
      const req = latestDeployReqByContentId.get(id) ?? null;
      return !isDeployCancelApprovalInProgress(req);
    });
  }, [latestDeployReqByContentId, publishedSelectedIds]);

  const deployDisabledReason = useMemo(() => {
    if (selectedContentIds.length === 0) {
      return '콘텐츠를 선택해 주세요.';
    }
    if (deployTargetIds.length === 0) {
      return '선택한 항목은 모두 발행 승인이 진행 중(접수/결재중/처리중)입니다. 추가 발행 신청을 할 수 없습니다.';
    }
    return undefined;
  }, [deployTargetIds.length, selectedContentIds.length]);

  const cancelDisabledReason = useMemo(() => {
    if (selectedContentIds.length === 0) {
      return '콘텐츠를 선택해 주세요.';
    }
    if (publishedSelectedIds.length === 0) {
      return '발행(PUBLISHED) 상태 콘텐츠만 발행 취소를 신청할 수 있습니다.';
    }
    if (cancelTargetEligibleIds.length === 0) {
      return '선택한 발행 콘텐츠는 모두 발행 취소 승인이 진행 중입니다. 추가 신청을 할 수 없습니다.';
    }
    return undefined;
  }, [
    cancelTargetEligibleIds.length,
    publishedSelectedIds.length,
    selectedContentIds.length,
  ]);

  const openDeployWizardAfterApprovalCheck = useCallback(() => {
    void (async () => {
      if (!canRequestDeploy) {
        toast({ title: '발행 신청 권한이 없습니다.', variant: 'warning' });
        return;
      }
      if (selectedContentIds.length === 0) {
        return;
      }
      if (deployTargetIds.length === 0) {
        toast({
          title: '발행 신청 불가',
          description:
            '선택한 콘텐츠는 모두 발행 승인이 진행 중입니다. 결재가 완료된 뒤 다시 시도해 주세요.',
          variant: 'warning',
        });
        return;
      }
      if (deployTargetIds.length !== selectedContentIds.length) {
        toast({
          title: '일부 항목 제외',
          description:
            '발행 승인이 진행 중인 콘텐츠는 발행 신청 대상에서 제외됩니다.',
          variant: 'warning',
        });
      }
      try {
        const ok = await ensureApprovalLineForDeploy(router);
        if (ok) {
          setDeployWizardContentIds(deployTargetIds);
          setDeployModalOpen(true);
        }
      } catch (e) {
        toast({
          title: '결재 라인 확인 실패',
          description: e instanceof Error ? e.message : '요청 실패',
          variant: 'warning',
        });
      }
    })();
  }, [
    canRequestDeploy,
    deployTargetIds,
    router,
    selectedContentIds.length,
    toast,
  ]);
  const openCancelWizardAfterApprovalCheck = useCallback(() => {
    void (async () => {
      if (!canRequestDeploy) {
        toast({ title: '발행 취소 신청 권한이 없습니다.', variant: 'warning' });
        return;
      }
      if (publishedSelectedIds.length === 0) {
        toast({
          title: '발행 취소 불가',
          description:
            '발행(PUBLISHED) 상태의 콘텐츠만 발행 취소를 신청할 수 있습니다.',
          variant: 'warning',
        });
        return;
      }
      if (publishedSelectedIds.length !== selectedContentIds.length) {
        toast({
          title: '일부 항목 제외',
          description:
            '발행(PUBLISHED)이 아닌 콘텐츠는 발행 취소 대상에서 제외됩니다.',
          variant: 'warning',
        });
      }
      if (cancelTargetEligibleIds.length === 0) {
        toast({
          title: '발행 취소 불가',
          description:
            '선택한 발행 콘텐츠는 모두 발행 취소 승인이 진행 중입니다. 결재가 완료된 뒤 다시 시도해 주세요.',
          variant: 'warning',
        });
        return;
      }
      if (cancelTargetEligibleIds.length !== publishedSelectedIds.length) {
        toast({
          title: '일부 항목 제외',
          description:
            '발행 취소 승인이 진행 중인 콘텐츠는 대상에서 제외됩니다.',
          variant: 'warning',
        });
      }
      try {
        const ok = await ensureApprovalLineForDeploy(router);
        if (ok) {
          setCancelTargetIds(cancelTargetEligibleIds);
          setCancelModalOpen(true);
        }
      } catch (e) {
        toast({
          title: '결재 라인 확인 실패',
          description: e instanceof Error ? e.message : '요청 실패',
          variant: 'warning',
        });
      }
    })();
  }, [
    cancelTargetEligibleIds,
    canRequestDeploy,
    publishedSelectedIds,
    router,
    selectedContentIds.length,
    toast,
  ]);
  const allSelected =
    contents.length > 0 && selectedContentIds.length === contents.length;
  const toggleAllSelection = useCallback(() => {
    setSelectedContentIds(allSelected ? [] : contents.map((c) => c.id));
  }, [allSelected, contents]);
  const toggleOneSelection = useCallback((id: number) => {
    setSelectedContentIds((prev) => toggleSelectedId(prev, id));
  }, []);

  const selectionColumn = useMemo(
    () =>
      buildSelectionColumn({
        contents,
        selectedIds: selectedContentIds,
        onToggleAll: toggleAllSelection,
        onToggleOne: toggleOneSelection,
      }),
    [contents, selectedContentIds, toggleAllSelection, toggleOneSelection],
  );

  const tableColumns = useMemo(
    () => [selectionColumn as any, ...contentColumns],
    [contentColumns, selectionColumn],
  );

  const serviceStatusOptions = useMemo(() => {
    return [
      { value: '', label: '전체' },
      ...Object.entries(SERVICE_STATUS_LABELS).map(([value, label]) => ({
        value,
        label,
      })),
    ];
  }, []);

  const statusOptions = useMemo(() => {
    return [
      { value: '', label: '전체' },
      ...DEPLOY_QUEUE_STATUS_OPTIONS.filter((o) => o.value !== ''),
    ];
  }, []);

  const workflowStatusOptions = useMemo(() => {
    return [
      { value: '', label: '전체' },
      ...WORKFLOW_STATUS_SELECT_KEYS.map((key) => ({
        value: key,
        label: workflowStatusLabel(key),
      })),
    ];
  }, []);

  return (
    <div className="w-full space-y-6">
      <SiteMapTreePanel
        visibleTree={visibleTree}
        siteNodes={siteNodes}
        selectedSiteNodeId={effectiveSiteNodeId}
        onSelectSiteNode={onSelectSiteNode}
        expandedNodeIds={expandedNodeIds}
        setExpandedNodeIds={setExpandedNodeIds}
        openCreateModal={openCreateModal}
        openEditModal={openEditModal}
        openDeleteNodeModal={openDeleteNodeModal}
        deleteSiteNode={deleteSiteNode}
        nodeDeleteCheckLoading={nodeDeleteCheckLoading}
        canManageLeafModule={canManageLeafModule}
        canCreateSiteNodes={canCreateSiteNodes}
        canUpdateSiteNodes={canUpdateSiteNodes}
        canDeleteSiteNodes={canDeleteSiteNodes}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((v) => !v)}
      />

      <div className="space-y-3">
        <div className="rounded-xl border border-[#22313f] bg-[#2c3e50] px-3 py-2.5 text-sm text-white shadow-sm">
          <div className="flex min-w-0 flex-nowrap items-center gap-3">
            <h3 className="shrink-0 text-sm font-semibold leading-none text-white">
              콘텐츠 제작
            </h3>
            <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
              <SelectedNodeSummary
                selectedNode={selectedNode}
                selectedNodePath={selectedNodePath}
              />
              <span className="shrink-0 text-xs text-white/80">
                {includeDescendantsText}
              </span>
            </div>
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <SystemGridToolbar
              className="mb-0 shrink-0"
              pageSize={pageSize}
              pageSizeOptions={CONTENT_PAGE_SIZE_OPTIONS}
              onPageSizeChange={onPageSizeChange}
              page={page}
              totalPages={totalPages}
              total={total}
              rowCount={contents.length}
            />
            <form
              className="order-3 w-full min-w-0 sm:order-none sm:flex-1"
              onSubmit={(e) => {
                e.preventDefault();
                applySearch();
              }}
              role="search"
            >
              <div className="flex w-full flex-wrap items-center justify-start gap-2 sm:justify-center">
                <Input
                  className={cn(
                    FILTER_CONTROL_CLASS,
                    'w-full min-w-[10rem] max-w-[18rem] shrink-0',
                  )}
                  placeholder="제목, URL, 작성자 검색…"
                  value={draftFilters.q}
                  onChange={(ev) =>
                    setDraftFilters({ ...draftFilters, q: ev.target.value })
                  }
                  aria-label="콘텐츠 검색어"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 shrink-0 whitespace-nowrap"
                  onClick={() => setFiltersExpanded((v) => !v)}
                >
                  {filtersExpanded ? (
                    <IconChevronUp className="mr-1" />
                  ) : (
                    <IconChevronDown className="mr-1" />
                  )}
                  상세 필터
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 shrink-0"
                  onClick={resetSearch}
                >
                  <IconRotateCcw className="mr-1" />
                  초기화
                </Button>
                <Button type="submit" size="sm" className="h-9 shrink-0">
                  <IconSearch className="mr-1" />
                  검색
                </Button>
              </div>
            </form>
            <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-3">
              {canRequestDeploy ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      selectedContentIds.length === 0 ||
                      deployTargetIds.length === 0
                    }
                    onClick={openDeployWizardAfterApprovalCheck}
                    title={deployDisabledReason}
                  >
                    <IconSave className="mr-1" />
                    발행신청
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      selectedContentIds.length === 0 ||
                      publishedSelectedIds.length === 0 ||
                      cancelTargetEligibleIds.length === 0
                    }
                    onClick={openCancelWizardAfterApprovalCheck}
                    title={cancelDisabledReason}
                  >
                    <IconX className="mr-1" />
                    발행취소
                  </Button>
                </>
              ) : null}
              {canCreateContentFlow ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!hasSingleSelectedContent}
                  title={
                    hasSingleSelectedContent
                      ? undefined
                      : '콘텐츠를 1개만 선택해 주세요.'
                  }
                  onClick={() => {
                    const one = selectedContents[0];
                    if (one == null) {
                      return;
                    }
                    const sourceId = one.id;
                    const parentId =
                      one.siteNodeId ?? effectiveSiteNodeId ?? null;
                    const presetName = `${one.title} (복사)`;
                    openCreateModal(parentId, {
                      cmsFixed: true,
                      presetName,
                      copyFromContentId: sourceId,
                    });
                  }}
                >
                  <IconCopy className="mr-1" />
                  콘텐츠 복사
                </Button>
              ) : null}
            </div>
          </div>

          {filtersExpanded ? (
            <form
              className="rounded-xl border border-slate-200/90 bg-white p-3 shadow-sm"
              onSubmit={(e) => {
                e.preventDefault();
                applySearch();
              }}
              role="search"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                {/* 그리드 컬럼 순서에 맞춤(작성자부터 포함) */}
                <FilterTextField
                  label="ID"
                  value={draftFilters.id}
                  onChange={(v) => setDraftFilters({ ...draftFilters, id: v })}
                  placeholder="예: 123"
                />
                <FilterTextField
                  label="제목"
                  value={draftFilters.title}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, title: v })
                  }
                  placeholder="제목 일부"
                />
                <FilterTextField
                  label="URL (slug)"
                  value={draftFilters.slug}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, slug: v })
                  }
                  placeholder="test"
                />
                <SelectField
                  label="상태"
                  value={draftFilters.status}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, status: v })
                  }
                  options={statusOptions}
                />
                <SelectField
                  label="발행 상태"
                  value={draftFilters.serviceStatus}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, serviceStatus: v })
                  }
                  options={serviceStatusOptions}
                />
                <DatetimeLocalField
                  label="발행 상태 시각(From)"
                  value={draftFilters.serviceStatusAtFrom}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, serviceStatusAtFrom: v })
                  }
                  timePreset="start"
                />
                <DatetimeLocalField
                  label="발행 상태 시각(To)"
                  value={draftFilters.serviceStatusAtTo}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, serviceStatusAtTo: v })
                  }
                  timePreset="end"
                />
                <FilterTextField
                  label="발행 상태 작성자"
                  value={draftFilters.serviceStatusActor}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, serviceStatusActor: v })
                  }
                  placeholder="userid 또는 이름"
                />

                <SelectField
                  label="워크플로 상태"
                  value={draftFilters.workflowStatus}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, workflowStatus: v })
                  }
                  options={workflowStatusOptions}
                />
                <DatetimeLocalField
                  label="워크플로우 상태 시각(From)"
                  value={draftFilters.workflowStatusAtFrom}
                  onChange={(v) =>
                    setDraftFilters({
                      ...draftFilters,
                      workflowStatusAtFrom: v,
                    })
                  }
                  timePreset="start"
                />
                <DatetimeLocalField
                  label="워크플로우 상태 시각(To)"
                  value={draftFilters.workflowStatusAtTo}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, workflowStatusAtTo: v })
                  }
                  timePreset="end"
                />
                <FilterTextField
                  label="워크플로우 상태 작성자"
                  value={draftFilters.workflowStatusActor}
                  onChange={(v) =>
                    setDraftFilters({ ...draftFilters, workflowStatusActor: v })
                  }
                  placeholder="userid 또는 이름"
                />

                {/* 그리드 컬럼 외 보조 검색(필요 시) */}
              </div>
            </form>
          ) : null}

          <SystemDataTable
            data={contents}
            columns={tableColumns as any}
            getRowId={getContentRowId}
            loading={isLoading}
            error={listError ? '콘텐츠 목록을 불러오지 못했습니다.' : null}
            onRetry={() => void refetchContents()}
            emptyDescription="검색 조건을 바꾸거나 새 콘텐츠를 만들어 보세요."
            emptyAction={
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetSearch}
                >
                  검색 초기화
                </Button>
                {canCreateContentFlow ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => openCreateModal(selectedSiteNodeId)}
                  >
                    새 콘텐츠
                  </Button>
                ) : null}
              </>
            }
            sorting={contentSorting}
            onSortingChange={(next) => {
              setPage(0);
              setContentSorting(next);
            }}
            manualSorting
            emptyLabel="콘텐츠가 없습니다."
          />
        </div>
        <PaginationNumberBar
          page={page}
          totalPages={totalPages}
          total={total}
          onPageChange={setPage}
        />
      </div>

      <DeployWizardModal
        open={deployModalOpen}
        onClose={() => setDeployModalOpen(false)}
        mode="DEPLOY"
        contentIds={deployWizardContentIds}
        onSubmitted={() => {
          // 목록의 발행 상태 pill/버튼 비활성화 등에 사용
          queryClient
            .invalidateQueries({ queryKey: ['deploy-request-by-content'] })
            .catch(() => undefined);
        }}
      />
      <DeployWizardModal
        open={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        mode="CANCEL"
        contentIds={cancelTargetIds}
        onSubmitted={() => {
          queryClient
            .invalidateQueries({ queryKey: ['deploy-request-by-content'] })
            .catch(() => undefined);
        }}
      />

      <SiteNodeDeleteModal
        open={nodeDeleteModalOpen}
        onClose={closeDeleteNodeModal}
        nodeDeleteContext={nodeDeleteContext}
        nodeDeleteConfirmText={nodeDeleteConfirmText}
        setNodeDeleteConfirmText={setNodeDeleteConfirmText}
        deletePending={deleteSiteNode.isPending}
        onConfirmDelete={runDeleteNode}
      />

      <SiteNodeFormModal
        open={nodeModalOpen}
        onClose={() => setNodeModalOpen(false)}
        nodeModalTitle={nodeModalTitle}
        nodeForm={nodeForm}
        setNodeForm={setNodeForm}
        isCmsCreateFixedMode={isCmsCreateFixedMode}
        allowedBindingTypes={allowedBindingTypes}
        appScreenBindingOptions={appScreenBindingOptions}
        appScreenBindingRefTrimmed={appScreenBindingRefTrimmed}
        showLegacyUnknownAppScreen={showLegacyUnknownAppScreen}
        showKnownAppScreenNotInSelect={showKnownAppScreenNotInSelect}
        siteNodes={siteNodes}
        nodeFieldClassName={nodeFieldClassName}
        childSiteNodesCount={editingNodeDescendantsCount}
        slugFieldClassName={slugFieldClassName}
        createPending={createSiteNode.isPending}
        updatePending={updateSiteNode.isPending}
        onSave={saveNode}
        canSaveNode={
          editingNodeId == null ? canCreateSiteNodes : canUpdateSiteNodes
        }
        canManageLeafModule={canManageLeafModule}
      />
    </div>
  );
}

export default function ContentsPage() {
  return <ContentsPageView {...useContentsPageModel()} />;
}
