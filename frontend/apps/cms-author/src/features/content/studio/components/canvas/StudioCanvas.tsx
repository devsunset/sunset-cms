'use client';

import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { LayoutTemplate, Redo2, Siren, Undo2 } from 'lucide-react';

import { PreviewRulerLayout } from '@/features/content/content/components/PreviewViewportShell';
import { StudioCanvasOutlineModal } from '@/features/content/studio/components/canvas/StudioCanvasOutlineModal';
import {
  layoutChildSortableId,
  type LayoutSlot,
  layoutSlotDroppableId,
  STUDIO_CANVAS_DROP_ZONE_ID,
  studioBlockElementId,
  type StudioSerializedBlock,
} from '@/features/content/studio/model/studio-blocks';

import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ClientContentBlockRenderer,
  CmsBlockView,
  getBlockDefinition,
  sanitizeRichTextHtml,
  studioBlocksToContentBlocksForPreview,
} from '@sunset/cms-blocks';
import { cn } from '@sunset/ui';

type StudioCanvasProps = Readonly<{
  blocks: readonly StudioSerializedBlock[];
  onEditBlock: (blockId: string) => void;
  onDeleteBlock: (blockId: string) => void;
  onDuplicateBlock: (blockId: string) => void;
  onRemoveLayoutChild?: (layoutId: string, slot: LayoutSlot, childId: string) => void;
  fullscreen?: boolean;
  onToggleFullscreen?: () => void;
  showFullscreenToggle?: boolean;
  publisherPreview?: boolean;
  onTogglePublisherPreview?: () => void;
  showPublisherPreviewToggle?: boolean;
  /** 캔버스 카드 하단 오른쪽(저장/삭제 등) */
  footerActions?: ReactNode;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  /** 로컬 초안 복구(경광등): 표시할 때만 전달 */
  localDraftRestoreAvailable?: boolean;
  onLocalDraftRestoreClick?: () => void;
  /** 활성 콘텐츠 유형(템플릿) 불러오기 모달 열기 — 응급복구 버튼 왼쪽에 표시 */
  onOpenContentTemplateModal?: () => void;
}>;

type SortableStudioBlockItemProps = Readonly<{
  block: StudioSerializedBlock;
  onEditBlock: (blockId: string) => void;
  onDeleteBlock: (blockId: string) => void;
  onDuplicateBlock: (blockId: string) => void;
  onRemoveLayoutChild?: (layoutId: string, slot: LayoutSlot, childId: string) => void;
}>;

type LayoutSlotDropZoneProps = Readonly<{
  layoutId: string;
  slot: LayoutSlot;
  title: string;
  items: readonly StudioSerializedBlock[];
  onEditChild: (blockId: string) => void;
  onRemoveChild?: (layoutId: string, slot: LayoutSlot, childId: string) => void;
}>;

type LayoutChildCardProps = Readonly<{
  layoutId: string;
  slot: LayoutSlot;
  child: StudioSerializedBlock;
  collapsed: boolean;
  onToggleCollapsed: (childId: string) => void;
  onEditChild: (blockId: string) => void;
  onRemoveChild?: (layoutId: string, slot: LayoutSlot, childId: string) => void;
}>;

function LayoutChildCard({ layoutId, slot, child, collapsed, onToggleCollapsed, onEditChild, onRemoveChild }: LayoutChildCardProps) {
  const sortableId = layoutChildSortableId(layoutId, slot, child.id);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging, isOver } = useSortable({
    id: sortableId,
    data: { source: 'layout-child', layoutId, slot, childId: child.id },
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };
  const def = getBlockDefinition(child.type);
  const label = def?.label ?? child.type;
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'rounded-md border bg-white',
        isOver ? 'border-blue-400 ring-2 ring-blue-200/70' : 'border-slate-200',
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-2 py-1.5">
        <div className="flex min-w-0 flex-1 items-center gap-1">
          <button
            type="button"
            className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            title="자식 순서 변경"
            aria-label="자식 순서 변경"
            {...attributes}
            {...listeners}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
              <path d="M8 6h8" strokeLinecap="round" />
              <path d="M8 12h8" strokeLinecap="round" />
              <path d="M8 18h8" strokeLinecap="round" />
            </svg>
          </button>
          <span className="min-w-0 truncate text-[11px] font-semibold text-slate-700" title={label}>{label}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="rounded px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
            title={collapsed ? '펼치기' : '접기'}
            aria-label={collapsed ? '펼치기' : '접기'}
            onClick={() => onToggleCollapsed(child.id)}
          >
            {collapsed ? '펼침' : '접기'}
          </button>
          <button
            type="button"
            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            title="블록 설정"
            aria-label="블록 설정"
            onClick={() => onEditChild(child.id)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
              <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.84l.05.05a2 2 0 1 1-2.83 2.83l-.05-.05a1.7 1.7 0 0 0-1.84-.34 1.7 1.7 0 0 0-1.03 1.57V21a2 2 0 1 1-4 0v-.08a1.7 1.7 0 0 0-1.03-1.57 1.7 1.7 0 0 0-1.84.34l-.05.05a2 2 0 1 1-2.83-2.83l.05-.05A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.57-1.03H3a2 2 0 1 1 0-4h.03A1.7 1.7 0 0 0 4.6 8.94a1.7 1.7 0 0 0-.34-1.84l-.05-.05a2 2 0 1 1 2.83-2.83l.05.05A1.7 1.7 0 0 0 8.93 4.6 1.7 1.7 0 0 0 9.96 3.03V3a2 2 0 1 1 4 0v.03A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.84-.34l.05-.05a2 2 0 0 1 2.83 2.83l-.05.05A1.7 1.7 0 0 0 19.4 8.94c.2.47.6.8 1.1.9H21a2 2 0 1 1 0 4h-.5c-.5.1-.9.43-1.1.9z" />
            </svg>
          </button>
          {onRemoveChild ? (
            <button
              type="button"
              className="rounded p-1 text-rose-500 hover:bg-rose-50 hover:text-rose-600"
              title="레이아웃에서 제거"
              aria-label="레이아웃에서 제거"
              onClick={() => onRemoveChild(layoutId, slot, child.id)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
                <path d="M3 6h18" strokeLinecap="round" />
                <path d="M8 6V4h8v2" strokeLinecap="round" />
                <path d="M19 6l-1 14H6L5 6" strokeLinejoin="round" />
              </svg>
            </button>
          ) : null}
        </div>
      </div>
      {collapsed ? null : (
        <div className="p-2">
          <CmsBlockView block={child} />
        </div>
      )}
    </div>
  );
}

function LayoutSlotDropZone({ layoutId, slot, title, items, onEditChild, onRemoveChild }: LayoutSlotDropZoneProps) {
  const [collapsedChildIds, setCollapsedChildIds] = useState<Set<string>>(() => new Set());
  const { setNodeRef, isOver } = useDroppable({
    id: layoutSlotDroppableId(layoutId, slot),
    data: { source: 'layout-slot', layoutId, slot },
  });
  const sortableIds = items.map((c) => layoutChildSortableId(layoutId, slot, c.id));
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'min-h-[4.5rem] rounded-lg border-2 border-dashed p-2 transition-colors',
        isOver ? 'border-blue-400 bg-blue-50/60' : 'border-slate-200 bg-slate-50/60',
      )}
      aria-label={title}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{title}</span>
        <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-slate-600">
          {items.length}
        </span>
      </div>
      <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
      {items.length === 0 ? (
        <div className="rounded-md bg-white/70 px-2 py-2 text-xs text-slate-500">여기에 드래그해서 추가</div>
      ) : (
        <div className="space-y-2">
          {items.map((child) => (
            <LayoutChildCard
              key={child.id}
              layoutId={layoutId}
              slot={slot}
              child={child}
              collapsed={collapsedChildIds.has(child.id)}
              onToggleCollapsed={(childId) => {
                setCollapsedChildIds((prev) => {
                  const next = new Set(prev);
                  if (next.has(childId)) next.delete(childId);
                  else next.add(childId);
                  return next;
                });
              }}
              onEditChild={onEditChild}
              onRemoveChild={onRemoveChild}
            />
          ))}
        </div>
      )}
      </SortableContext>
    </div>
  );
}

function SortableStudioBlockItem({ block, onEditBlock, onDeleteBlock, onDuplicateBlock, onRemoveLayoutChild }: SortableStudioBlockItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: block.id,
    data: { source: 'canvas', blockId: block.id },
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  };
  const definition = getBlockDefinition(block.type);
  if (definition == null) {
    return null;
  }
  const label = definition.label;
  return (
    <div
      id={studioBlockElementId(block.id)}
      ref={setNodeRef}
      style={style}
      className={cn(
        'scroll-mt-4 rounded-lg border bg-white shadow-sm',
        isDragging ? 'border-blue-400 ring-2 ring-blue-200' : 'border-slate-200',
      )}
    >
      <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2">
        <button
          type="button"
          className="shrink-0 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          title="순서 변경"
          aria-label="순서 변경"
          {...attributes}
          {...listeners}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
            <path d="M8 6h8" strokeLinecap="round" />
            <path d="M8 12h8" strokeLinecap="round" />
            <path d="M8 18h8" strokeLinecap="round" />
          </svg>
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold uppercase tracking-wide text-slate-500" title={label}>{label}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            title={block.type === 'LAYOUT_ROW' ? '레이아웃 설정' : '블록 설정'}
            aria-label={block.type === 'LAYOUT_ROW' ? '레이아웃 설정' : '블록 설정'}
            onClick={() => {
              onEditBlock(block.id);
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
              <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.84l.05.05a2 2 0 1 1-2.83 2.83l-.05-.05a1.7 1.7 0 0 0-1.84-.34 1.7 1.7 0 0 0-1.03 1.57V21a2 2 0 1 1-4 0v-.08a1.7 1.7 0 0 0-1.03-1.57 1.7 1.7 0 0 0-1.84.34l-.05.05a2 2 0 1 1-2.83-2.83l.05-.05A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.57-1.03H3a2 2 0 1 1 0-4h.03A1.7 1.7 0 0 0 4.6 8.94a1.7 1.7 0 0 0-.34-1.84l-.05-.05a2 2 0 1 1 2.83-2.83l.05.05A1.7 1.7 0 0 0 8.93 4.6 1.7 1.7 0 0 0 9.96 3.03V3a2 2 0 1 1 4 0v.03A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.84-.34l.05-.05a2 2 0 1 1 2.83 2.83l-.05.05A1.7 1.7 0 0 0 19.4 8.94c.2.47.6.8 1.1.9H21a2 2 0 1 1 0 4h-.5c-.5.1-.9.43-1.1.9z" />
            </svg>
          </button>
          <button
            type="button"
            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            title="블록 복제"
            aria-label="블록 복제"
            onClick={() => {
              onDuplicateBlock(block.id);
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
              />
            </svg>
          </button>
          <button
            type="button"
            className="rounded p-1 text-rose-500 hover:bg-rose-50 hover:text-rose-600"
            title="블록 삭제"
            aria-label="블록 삭제"
            onClick={() => {
              onDeleteBlock(block.id);
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
              <path d="M3 6h18" strokeLinecap="round" />
              <path d="M8 6V4h8v2" strokeLinecap="round" />
              <path d="M19 6l-1 14H6L5 6" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>
      <div className="p-4">
        {block.type === 'LAYOUT_ROW' ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <LayoutSlotDropZone
                layoutId={block.id}
                slot="left"
                title="LEFT"
                items={(block.data as any).columns.left}
                onEditChild={onEditBlock}
                onRemoveChild={onRemoveLayoutChild}
              />
              <LayoutSlotDropZone
                layoutId={block.id}
                slot="right"
                title="RIGHT"
                items={(block.data as any).columns.right}
                onEditChild={onEditBlock}
                onRemoveChild={onRemoveLayoutChild}
              />
            </div>
          </div>
        ) : (
          <CmsBlockView block={block} />
        )}
      </div>
    </div>
  );
}

type StudioCanvasPublisherLayoutProps = Readonly<{
  previewBlocks: readonly unknown[];
  footerActions?: ReactNode;
  fullscreen: boolean;
  onToggleFullscreen?: () => void;
  showFullscreenToggle: boolean;
  onTogglePublisherPreview?: () => void;
  showPublisherPreviewToggle: boolean;
}>;

function StudioCanvasPublisherLayout({
  previewBlocks,
  footerActions,
  fullscreen,
  onToggleFullscreen,
  showFullscreenToggle,
  onTogglePublisherPreview,
  showPublisherPreviewToggle,
}: StudioCanvasPublisherLayoutProps) {
  return (
    <section className="flex h-full min-h-[34rem] min-w-0 flex-col rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-slate-200 px-4 py-3">
        <div className="min-w-0">
          <h2 className="shrink-0 whitespace-nowrap text-sm font-semibold text-slate-900 [word-break:keep-all]">퍼블리셔 미리보기</h2>
        </div>
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
          {showPublisherPreviewToggle ? (
            <button
              type="button"
              role="switch"
              aria-checked
              title="랜더링/편집 모드 전환"
              aria-label="랜더링/편집 모드 전환"
              onClick={() => {
                onTogglePublisherPreview?.();
              }}
              className={cn(
                'relative inline-flex h-5 w-10 items-center rounded-full transition-colors',
                'bg-blue-500',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40',
              )}
            >
              <span
                className={cn(
                  'absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform',
                  'translate-x-5',
                )}
              />
            </button>
          ) : null}
          {showFullscreenToggle ? (
            <button
              type="button"
              className={cn(
                'rounded-md border border-transparent bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600 transition-colors',
                'hover:border-slate-200 hover:bg-slate-200/80',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40',
              )}
              title={fullscreen ? '전체화면 종료 (ESC)' : '전체화면'}
              aria-label={fullscreen ? '전체화면 종료' : '전체화면'}
              onClick={() => {
                onToggleFullscreen?.();
              }}
            >
              {fullscreen ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
                  <path d="M6 6l12 12" strokeLinecap="round" />
                  <path d="M18 6L6 18" strokeLinecap="round" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
                  <path d="M8 3H5a2 2 0 0 0-2 2v3" strokeLinecap="round" />
                  <path d="M16 3h3a2 2 0 0 1 2 2v3" strokeLinecap="round" />
                  <path d="M8 21H5a2 2 0 0 1-2-2v-3" strokeLinecap="round" />
                  <path d="M16 21h3a2 2 0 0 0 2-2v-3" strokeLinecap="round" />
                </svg>
              )}
            </button>
          ) : null}
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-auto">
        <PreviewRulerLayout>
          <ClientContentBlockRenderer blocks={previewBlocks as never} sanitizeHtml={sanitizeRichTextHtml} />
        </PreviewRulerLayout>
      </div>
      {footerActions == null ? null : (
        <footer className="flex min-w-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-4 py-3">
          {footerActions}
        </footer>
      )}
    </section>
  );
}

type StudioCanvasEditorLayoutProps = Readonly<{
  blocks: readonly StudioSerializedBlock[];
  onEditBlock: (blockId: string) => void;
  onDeleteBlock: (blockId: string) => void;
  onDuplicateBlock: (blockId: string) => void;
  onRemoveLayoutChild?: (layoutId: string, slot: LayoutSlot, childId: string) => void;
  setNodeRef: (node: HTMLElement | null) => void;
  isOver: boolean;
  outlineOpen: boolean;
  onCloseOutline: () => void;
  onPickBlock: (blockId: string) => void;
  footerActions?: ReactNode;
  fullscreen: boolean;
  onToggleFullscreen?: () => void;
  showFullscreenToggle: boolean;
  showPublisherPreviewToggle: boolean;
  onTogglePublisherPreview?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  localDraftRestoreAvailable?: boolean;
  onLocalDraftRestoreClick?: () => void;
  onOpenContentTemplateModal?: () => void;
}>;

type StudioCanvasEditorHeaderToolbarProps = Readonly<{
  blockCount: number;
  fullscreen: boolean;
  showFullscreenToggle: boolean;
  showPublisherPreviewToggle: boolean;
  onToggleFullscreen?: () => void;
  onTogglePublisherPreview?: () => void;
  onPickBlock: (blockId: string) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  localDraftRestoreAvailable?: boolean;
  onLocalDraftRestoreClick?: () => void;
  onOpenContentTemplateModal?: () => void;
}>;

const canvasHeaderIconBtnClass = cn(
  'shrink-0 whitespace-nowrap rounded-md border border-transparent bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600 transition-colors [word-break:keep-all]',
  'hover:border-slate-200 hover:bg-slate-200/80',
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40',
);

function CanvasHeaderUndoRedoGroup(
  props: Readonly<{
    onUndo: (() => void) | undefined;
    onRedo: (() => void) | undefined;
    canUndo: boolean;
    canRedo: boolean;
  }>,
) {
  const { onUndo, onRedo, canUndo, canRedo } = props;
  if (onUndo == null || onRedo == null) {
    return null;
  }
  const disabledUndo = !canUndo;
  const disabledRedo = !canRedo;
  return (
    <>
      <button
        type="button"
        className={cn(
          canvasHeaderIconBtnClass,
          disabledUndo && 'cursor-not-allowed opacity-40 hover:border-transparent hover:bg-slate-100',
        )}
        disabled={disabledUndo}
        title="되돌리기"
        aria-label="되돌리기"
        onClick={() => {
          onUndo();
        }}
      >
        <Undo2 className="h-4 w-4" aria-hidden />
      </button>
      <button
        type="button"
        className={cn(
          canvasHeaderIconBtnClass,
          disabledRedo && 'cursor-not-allowed opacity-40 hover:border-transparent hover:bg-slate-100',
        )}
        disabled={disabledRedo}
        title="다시 실행"
        aria-label="다시 실행"
        onClick={() => {
          onRedo();
        }}
      >
        <Redo2 className="h-4 w-4" aria-hidden />
      </button>
    </>
  );
}

function CanvasHeaderPublisherPreviewSwitch(
  props: Readonly<{
    show: boolean;
    onTogglePublisherPreview?: () => void;
  }>,
) {
  const { show, onTogglePublisherPreview } = props;
  if (!show) {
    return null;
  }
  return (
    <button
      type="button"
      role="switch"
      aria-checked={false}
      title="랜더링/편집 모드 전환"
      aria-label="랜더링/편집 모드 전환"
      onClick={() => {
        onTogglePublisherPreview?.();
      }}
      className={cn(
        'relative inline-flex h-5 w-10 items-center rounded-full transition-colors',
        'bg-slate-200',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40',
      )}
    >
      <span
        className={cn(
          'absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform',
          'translate-x-0',
        )}
      />
    </button>
  );
}

function CanvasHeaderFullscreenToggleButton(
  props: Readonly<{
    show: boolean;
    fullscreen: boolean;
    onToggleFullscreen?: () => void;
  }>,
) {
  const { show, fullscreen, onToggleFullscreen } = props;
  if (!show) {
    return null;
  }
  const exitTitle = '전체화면 종료 (ESC)';
  const enterTitle = '전체화면';
  return (
    <button
      type="button"
      className={canvasHeaderIconBtnClass}
      title={fullscreen ? exitTitle : enterTitle}
      aria-label={fullscreen ? '전체화면 종료' : '전체화면'}
      onClick={() => {
        onToggleFullscreen?.();
      }}
    >
      {fullscreen ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
          <path d="M6 6l12 12" strokeLinecap="round" />
          <path d="M18 6L6 18" strokeLinecap="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
          <path d="M8 3H5a2 2 0 0 0-2 2v3" strokeLinecap="round" />
          <path d="M16 3h3a2 2 0 0 1 2 2v3" strokeLinecap="round" />
          <path d="M8 21H5a2 2 0 0 1-2-2v-3" strokeLinecap="round" />
          <path d="M16 21h3a2 2 0 0 0 2-2v-3" strokeLinecap="round" />
        </svg>
      )}
    </button>
  );
}

function CanvasHeaderContentTemplateLoadButton(
  props: Readonly<{
    onOpenContentTemplateModal?: () => void;
  }>,
) {
  const { onOpenContentTemplateModal } = props;
  if (onOpenContentTemplateModal == null) {
    return null;
  }
  return (
    <button
      type="button"
      className={cn(canvasHeaderIconBtnClass, 'inline-flex items-center gap-1.5')}
      title="콘텐츠 템플릿 불러오기"
      aria-label="콘텐츠 템플릿 불러오기"
      onClick={() => {
        onOpenContentTemplateModal();
      }}
    >
      <LayoutTemplate className="h-4 w-4 shrink-0" aria-hidden />
      <span className="max-w-[9rem] truncate text-[11px] sm:max-w-none">콘텐츠 템플릿 불러오기</span>
    </button>
  );
}

function CanvasHeaderLocalDraftRestoreButton(
  props: Readonly<{
    available: boolean;
    onLocalDraftRestoreClick?: () => void;
  }>,
) {
  const { available, onLocalDraftRestoreClick } = props;
  if (!available || onLocalDraftRestoreClick == null) {
    return null;
  }
  return (
    <button
      type="button"
      className={cn(
        'rounded-md border border-transparent bg-red-50 px-2 py-1 text-xs font-medium text-red-600 transition-colors',
        'hover:border-red-200 hover:bg-red-100/90',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40',
      )}
      title="이 브라우저에 저장된 로컬 편집본 불러오기"
      aria-label="로컬 편집본 불러오기"
      onClick={() => {
        onLocalDraftRestoreClick();
      }}
    >
      <Siren className="h-4 w-4" aria-hidden />
    </button>
  );
}

function CanvasHeaderOutlineBlockCountButton(
  props: Readonly<{
    blockCount: number;
    onPickBlock: (blockId: string) => void;
  }>,
) {
  const { blockCount, onPickBlock } = props;
  const empty = blockCount === 0;
  return (
    <button
      type="button"
      className={cn(
        canvasHeaderIconBtnClass,
        empty && 'cursor-not-allowed opacity-50 hover:border-transparent hover:bg-slate-100',
      )}
      disabled={empty}
      title={empty ? '블록이 없습니다' : '캔버스 구조(아웃라인) 보기'}
      aria-label={`블록 ${blockCount}개. 캔버스 구조 보기`}
      onClick={() => {
        if (blockCount > 0) {
          onPickBlock('__OPEN_OUTLINE__');
        }
      }}
    >
      {blockCount}개 블록
    </button>
  );
}

function StudioCanvasEditorHeaderToolbar({
  blockCount,
  fullscreen,
  showFullscreenToggle,
  showPublisherPreviewToggle,
  onToggleFullscreen,
  onTogglePublisherPreview,
  onPickBlock,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  localDraftRestoreAvailable = false,
  onLocalDraftRestoreClick,
  onOpenContentTemplateModal,
}: StudioCanvasEditorHeaderToolbarProps) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
      <CanvasHeaderContentTemplateLoadButton onOpenContentTemplateModal={onOpenContentTemplateModal} />
      <CanvasHeaderLocalDraftRestoreButton
        available={localDraftRestoreAvailable}
        onLocalDraftRestoreClick={onLocalDraftRestoreClick}
      />
      <CanvasHeaderUndoRedoGroup onUndo={onUndo} onRedo={onRedo} canUndo={canUndo} canRedo={canRedo} />
      <CanvasHeaderPublisherPreviewSwitch show={showPublisherPreviewToggle} onTogglePublisherPreview={onTogglePublisherPreview} />
      <CanvasHeaderFullscreenToggleButton
        show={showFullscreenToggle}
        fullscreen={fullscreen}
        onToggleFullscreen={onToggleFullscreen}
      />
      <CanvasHeaderOutlineBlockCountButton blockCount={blockCount} onPickBlock={onPickBlock} />
    </div>
  );
}

function StudioCanvasEditorLayout({
  blocks,
  onEditBlock,
  onDeleteBlock,
  onDuplicateBlock,
  onRemoveLayoutChild,
  setNodeRef,
  isOver,
  outlineOpen,
  onCloseOutline,
  onPickBlock,
  footerActions,
  fullscreen,
  onToggleFullscreen,
  showFullscreenToggle,
  showPublisherPreviewToggle,
  onTogglePublisherPreview,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  localDraftRestoreAvailable,
  onLocalDraftRestoreClick,
  onOpenContentTemplateModal,
}: StudioCanvasEditorLayoutProps) {
  return (
    <section className="flex h-full min-h-[34rem] min-w-0 flex-col rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-slate-200 px-4 py-3">
        <div className="min-w-0">
          <h2 className="shrink-0 whitespace-nowrap text-sm font-semibold text-slate-900 [word-break:keep-all]">캔버스</h2>
        </div>
        <StudioCanvasEditorHeaderToolbar
          blockCount={blocks.length}
          fullscreen={fullscreen}
          showFullscreenToggle={showFullscreenToggle}
          showPublisherPreviewToggle={showPublisherPreviewToggle}
          onToggleFullscreen={onToggleFullscreen}
          onTogglePublisherPreview={onTogglePublisherPreview}
          onPickBlock={onPickBlock}
          onUndo={onUndo}
          onRedo={onRedo}
          canUndo={canUndo}
          canRedo={canRedo}
          localDraftRestoreAvailable={localDraftRestoreAvailable}
          onLocalDraftRestoreClick={onLocalDraftRestoreClick}
          onOpenContentTemplateModal={onOpenContentTemplateModal}
        />
      </header>
      <div
        ref={setNodeRef}
        className={cn('flex min-h-0 flex-1 flex-col overflow-auto p-4 transition-colors', isOver ? 'bg-blue-50/50' : 'bg-slate-50/50')}
      >
        {blocks.length === 0 ? (
          <div className="flex min-h-[18rem] flex-1 items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-white p-8 text-center">
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-700 [word-break:keep-all]">컴포넌트 패널에서 블록을 드래그하거나 + 버튼으로 추가하세요.</p>
            </div>
          </div>
        ) : (
          <SortableContext items={blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {blocks.map((block) => (
                <SortableStudioBlockItem
                  key={block.id}
                  block={block}
                  onEditBlock={onEditBlock}
                  onDeleteBlock={onDeleteBlock}
                  onDuplicateBlock={onDuplicateBlock}
                  onRemoveLayoutChild={onRemoveLayoutChild}
                />
              ))}
            </div>
          </SortableContext>
        )}
      </div>
      {footerActions == null ? null : (
        <footer className="flex min-w-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-4 py-3">
          {footerActions}
        </footer>
      )}
      <StudioCanvasOutlineModal
        open={outlineOpen}
        onClose={onCloseOutline}
        blocks={blocks}
        onPickBlock={(blockId) => {
          onPickBlock(blockId);
        }}
      />
    </section>
  );
}

export function StudioCanvas({
  blocks,
  onEditBlock,
  onDeleteBlock,
  onDuplicateBlock,
  onRemoveLayoutChild,
  fullscreen = false,
  onToggleFullscreen,
  showFullscreenToggle = true,
  publisherPreview = false,
  onTogglePublisherPreview,
  showPublisherPreviewToggle = false,
  footerActions,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  localDraftRestoreAvailable,
  onLocalDraftRestoreClick,
  onOpenContentTemplateModal,
}: StudioCanvasProps) {
  const [outlineOpen, setOutlineOpen] = useState(false);
  const { setNodeRef, isOver } = useDroppable({
    id: STUDIO_CANVAS_DROP_ZONE_ID,
    data: { source: 'canvas-drop-zone' },
  });

  const previewBlocks = useMemo(() => studioBlocksToContentBlocksForPreview(blocks), [blocks]);

  const scrollToBlock = (blockId: string) => {
    const el = document.getElementById(studioBlockElementId(blockId));
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  useEffect(() => {
    if (!fullscreen) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onToggleFullscreen?.();
      }
    };
    globalThis.addEventListener('keydown', onKeyDown);
    return () => {
      globalThis.removeEventListener('keydown', onKeyDown);
    };
  }, [fullscreen, onToggleFullscreen]);

  if (publisherPreview) {
    return (
      <StudioCanvasPublisherLayout
        previewBlocks={previewBlocks}
        footerActions={footerActions}
        fullscreen={fullscreen}
        onToggleFullscreen={onToggleFullscreen}
        showFullscreenToggle={showFullscreenToggle}
        onTogglePublisherPreview={onTogglePublisherPreview}
        showPublisherPreviewToggle={showPublisherPreviewToggle}
      />
    );
  }

  return (
    <StudioCanvasEditorLayout
      blocks={blocks}
      onEditBlock={onEditBlock}
      onDeleteBlock={onDeleteBlock}
      onDuplicateBlock={onDuplicateBlock}
      onRemoveLayoutChild={onRemoveLayoutChild}
      setNodeRef={setNodeRef}
      isOver={isOver}
      outlineOpen={outlineOpen}
      onCloseOutline={() => {
        setOutlineOpen(false);
      }}
      onPickBlock={(blockId) => {
        if (blockId === '__OPEN_OUTLINE__') {
          setOutlineOpen(true);
          return;
        }
        setOutlineOpen(false);
        scrollToBlock(blockId);
      }}
      footerActions={footerActions}
      fullscreen={fullscreen}
      onToggleFullscreen={onToggleFullscreen}
      showFullscreenToggle={showFullscreenToggle}
      showPublisherPreviewToggle={showPublisherPreviewToggle}
      onTogglePublisherPreview={onTogglePublisherPreview}
      onUndo={onUndo}
      onRedo={onRedo}
      canUndo={canUndo}
      canRedo={canRedo}
      localDraftRestoreAvailable={localDraftRestoreAvailable}
      onLocalDraftRestoreClick={onLocalDraftRestoreClick}
      onOpenContentTemplateModal={onOpenContentTemplateModal}
    />
  );
}

