'use client';


import type { SiteNode } from '@/features/content/types/site-node';
import { IconPencil, IconTrash } from '@/shared/components/ui-icons';

import { Button } from '@sunset/ui';

export const CONTENTS_PAGE_COLLAPSED_KEY = 'cms-contents-page-collapsed';

export function toggleSelectedId(prev: readonly number[], id: number): number[] {
  return prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
}

export function buildSelectionColumn(params: {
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

export function SelectedNodeSummary({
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

export function RoleIcon({ role }: Readonly<{ role: string }>) {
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

export type EditDeleteMode = 'enabled' | 'disabled' | 'hidden';

export function getEditDeleteMode(params: {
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

export function PlaceholderControl() {
  return (
    <span
      className="inline-flex h-7 min-w-[3.75rem] shrink-0 items-center px-2"
      aria-hidden
    />
  );
}

export function toggleAriaLabel(params: {
  hasChildren: boolean;
  isExpanded: boolean;
}): string {
  if (!params.hasChildren) {
    return '하위 없음';
  }
  return params.isExpanded ? '접기' : '펼치기';
}

export function NodeActionButton({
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

export function EditControl(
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

export function DeleteControl(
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
