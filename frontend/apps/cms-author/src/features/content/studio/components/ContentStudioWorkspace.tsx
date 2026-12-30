'use client';

import {
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { StudioCanvas } from '@/features/content/studio/components/canvas/StudioCanvas';
import { BlockEditorModal } from '@/features/content/studio/components/inspector/BlockEditorModal';
import { BlockPalette } from '@/features/content/studio/components/palette/BlockPalette';
import { STUDIO_CANVAS_DROP_ZONE_ID } from '@/features/content/studio/lib/model/studio-blocks';
import {
  useStudioBlocksHistoryCanRedo,
  useStudioBlocksHistoryCanUndo,
  useStudioBlocksHistoryStore,
} from '@/features/content/studio/lib/stores/studio-blocks-history-store';
import { ContentTemplateLoadModal } from '@/features/content/types/components/ContentTemplateLoadModal';
import { IconChevronRight } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import {
  type Active,
  closestCenter,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import {
  type AnyStudioBlock as StudioBlock,
  createDefaultBlock,
  duplicateStudioBlock,
  getBlockDefinition,
  isStudioBlockType,
  listBlockDefinitions,
} from '@sunset/cms-blocks';
import { cn } from '@sunset/ui';

/** 팔레트→캔버스: 포인터가 캔버스 드롭 영역 안에 있을 때만 인식. `closestCenter`는 세로로 맞은 캔버스 블록이 더 가깝다고 잡아 팔레트 안에서만 움직여도 추가되는 문제가 있음. */
const studioCollisionDetection: CollisionDetection = (args) => {
  if (args.active.data.current?.source === 'palette') {
    return pointerWithin(args);
  }
  return closestCenter(args);
};

/** 콘텐츠 스튜디오(본문 편집) — 팔레트 순서 localStorage 키 */
export const CONTENT_STUDIO_PALETTE_ORDER_STORAGE_KEY = 'cms-author:content-studio:palette-order' as const;

/** 콘텐츠 템플릿 관리(템플릿 편집) — 스튜디오와 동일 UI이나 순서 저장을 분리 */
export const CONTENT_TYPES_EDITOR_PALETTE_ORDER_STORAGE_KEY =
  'cms-author:content-types-editor:palette-order' as const;

const PALETTE_ITEM_ID_PREFIX = 'palette-item-';

function insertAt(blocks: readonly StudioBlock[], index: number, item: StudioBlock): StudioBlock[] {
  const next = [...blocks];
  const safe = Math.max(0, Math.min(index, blocks.length));
  next.splice(safe, 0, item);
  return next;
}

function appendLayoutChild(
  blocks: readonly StudioBlock[],
  layoutId: string,
  slot: 'left' | 'right',
  child: StudioBlock,
): StudioBlock[] {
  return blocks.map((b) => {
    if (b.id !== layoutId || b.type !== 'LAYOUT_ROW') {
      return b;
    }
    const data: any = b.data as any;
    const nextCols =
      slot === 'left'
        ? { left: [...data.columns.left, child], right: data.columns.right }
        : { left: data.columns.left, right: [...data.columns.right, child] };
    return { ...b, data: { ...data, columns: nextCols } };
  });
}

function removeLayoutChildFromBlocks(
  blocks: readonly StudioBlock[],
  layoutId: string,
  slot: 'left' | 'right',
  childId: string,
): StudioBlock[] {
  return blocks.map((b) => {
    if (b.id !== layoutId || b.type !== 'LAYOUT_ROW') {
      return b;
    }
    const data: any = b.data as any;
    const nextCols =
      slot === 'left'
        ? { left: data.columns.left.filter((c: any) => c.id !== childId), right: data.columns.right }
        : { left: data.columns.left, right: data.columns.right.filter((c: any) => c.id !== childId) };
    return { ...b, data: { ...data, columns: nextCols } };
  });
}

function takeLayoutChildFromBlocks(
  blocks: readonly StudioBlock[],
  layoutId: string,
  slot: 'left' | 'right',
  childId: string,
): { nextBlocks: StudioBlock[]; removed: StudioBlock | null } {
  let removed: StudioBlock | null = null;
  const nextBlocks = blocks.map((b) => {
    if (b.id !== layoutId || b.type !== 'LAYOUT_ROW') {
      return b;
    }
    const data: any = b.data as any;
    const sourceArr = slot === 'left' ? data.columns.left : data.columns.right;
    const found = sourceArr.find((c: any) => c.id === childId);
    if (found) {
      removed = found;
    }
    const nextCols =
      slot === 'left'
        ? { left: data.columns.left.filter((c: any) => c.id !== childId), right: data.columns.right }
        : { left: data.columns.left, right: data.columns.right.filter((c: any) => c.id !== childId) };
    return { ...b, data: { ...data, columns: nextCols } };
  });
  return { nextBlocks, removed };
}

function insertLayoutChildIntoBlocks(
  blocks: readonly StudioBlock[],
  layoutId: string,
  slot: 'left' | 'right',
  child: StudioBlock,
  index: number | null,
): StudioBlock[] {
  return blocks.map((b) => {
    if (b.id !== layoutId || b.type !== 'LAYOUT_ROW') {
      return b;
    }
    const data: any = b.data as any;
    const targetArr = slot === 'left' ? [...data.columns.left] : [...data.columns.right];
    const safeIndex = index == null ? targetArr.length : Math.max(0, Math.min(index, targetArr.length));
    targetArr.splice(safeIndex, 0, child);
    const nextCols =
      slot === 'left'
        ? { left: targetArr, right: data.columns.right }
        : { left: data.columns.left, right: targetArr };
    return { ...b, data: { ...data, columns: nextCols } };
  });
}

function isLayoutRowBlock(block: StudioBlock): boolean {
  return block.type === 'LAYOUT_ROW';
}

function getLayoutChildArray(
  blocks: readonly StudioBlock[],
  layoutId: string,
  slot: 'left' | 'right',
): readonly StudioBlock[] | null {
  const layout = blocks.find((b) => b.id === layoutId && isLayoutRowBlock(b));
  if (!layout) return null;
  const data: any = layout.data as any;
  return slot === 'left' ? data.columns.left : data.columns.right;
}

/** 루트·레이아웃 열 안쪽 등 트리 어디에 있든 id 로 블록 조회 */
function findBlockByIdDeep(blocks: readonly StudioBlock[], id: string): StudioBlock | null {
  for (const b of blocks) {
    if (b.id === id) {
      return b;
    }
    if (isLayoutRowBlock(b)) {
      const data: any = b.data as any;
      const inLeft = findBlockByIdDeep(data.columns.left, id);
      if (inLeft != null) {
        return inLeft;
      }
      const inRight = findBlockByIdDeep(data.columns.right, id);
      if (inRight != null) {
        return inRight;
      }
    }
  }
  return null;
}

/** 편집 저장 시 LAYOUT_ROW 자식·중첩 레이아웃까지 동일 id 를 치환 */
/** 블록 트리(자신 포함) 안에 해당 id가 있는지 — 자기 자손 슬롯으로 드롭해 블록이 사라지는 것 방지 */
function blockTreeContainsId(block: StudioBlock, id: string): boolean {
  if (block.id === id) return true;
  if (!isLayoutRowBlock(block)) return false;
  const data: any = block.data as any;
  return (
    data.columns.left.some((c: StudioBlock) => blockTreeContainsId(c, id)) ||
    data.columns.right.some((c: StudioBlock) => blockTreeContainsId(c, id))
  );
}

function replaceBlockByIdDeep(blocks: readonly StudioBlock[], id: string, next: StudioBlock): StudioBlock[] {
  return blocks.map((b) => {
    if (b.id === id) {
      return next;
    }
    if (isLayoutRowBlock(b)) {
      const data: any = b.data as any;
      return {
        ...b,
        data: {
          ...data,
          columns: {
            left: replaceBlockByIdDeep(data.columns.left, id, next),
            right: replaceBlockByIdDeep(data.columns.right, id, next),
          },
        },
      };
    }
    return b;
  });
}

function StudioPaletteExpandRail({ onExpand }: Readonly<{ onExpand: () => void }>) {
  return (
    <div className="flex min-h-0 flex-row items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2  xl:h-full xl:min-h-[12rem] xl:flex-col xl:justify-start xl:px-0 xl:py-3">
      <span className="text-sm font-semibold text-foreground [word-break:keep-all] xl:sr-only">컴포넌트</span>
      <button
        type="button"
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-muted"
        title="컴포넌트 패널 펼치기"
        aria-label="컴포넌트 패널 펼치기"
        onClick={onExpand}
      >
        <IconChevronRight className="h-4 w-4 rotate-90 xl:rotate-0" aria-hidden />
      </button>
    </div>
  );
}

function StudioDragOverlayPreview({
  active,
  blocks,
}: Readonly<{
  active: Active;
  blocks: readonly StudioBlock[];
}>) {
  const source = active.data.current?.source;
  if (source === 'palette') {
    const blockType = active.data.current?.blockType;
    if (typeof blockType !== 'string' || !isStudioBlockType(blockType)) {
      return null;
    }
    const def = getBlockDefinition(blockType);
    if (def == null) {
      return null;
    }
    return (
      <div className="pointer-events-none flex max-w-[18rem] cursor-grabbing select-none items-start gap-2 rounded-lg border border-foreground bg-card px-3 py-2.5 shadow-lg">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">{def.label}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground" title={def.description}>{def.description}</p>
        </div>
      </div>
    );
  }
  if (source === 'canvas') {
    const blockId = active.data.current?.blockId;
    const id = typeof blockId === 'string' ? blockId : String(active.id);
    const block = blocks.find((b) => b.id === id);
    if (block == null) {
      return null;
    }
    const def = getBlockDefinition(block.type);
    if (def == null) {
      return null;
    }
    return (
      <div className="pointer-events-none max-w-[min(20rem,90vw)] cursor-grabbing select-none rounded-lg border border-foreground bg-card px-3 py-2 shadow-lg">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{def.label}</p>
        <p className="mt-1 text-xs text-muted-foreground">캔버스에서 순서 변경</p>
      </div>
    );
  }
  return null;
}

type ContentStudioWorkspaceProps = Readonly<{
  blocks: StudioBlock[];
  setBlocks: Dispatch<SetStateAction<StudioBlock[]>>;
  /** 캔버스 카드 하단 오른쪽에 표시(폼 저장/삭제 등) */
  canvasFooterActions?: ReactNode;
  /** 콘텐츠 ID 등 변경 시 실행 취소 히스토리 초기화 */
  contentStudioHistoryKey?: string | number;
  /** 팔레트 순서 localStorage 키. 콘텐츠 스튜디오와 콘텐츠 유형(템플릿) 편집 등 화면별로 분리. 기본: 콘텐츠 스튜디오 키. */
  paletteOrderStorageKey?: string;
  /** 로컬 초안 복구(캔버스 헤더 경광등) */
  localDraftRestoreAvailable?: boolean;
  onLocalDraftRestoreClick?: () => void;
  /**
   * 팔레트에서 캔버스·레이아웃 슬롯으로 블록을 추가할 때 속성 모달을 바로 연다.
   * 콘텐츠 유형(템플릿) 편집에서는 false로 두고, 블록의「설정」으로만 연다.
   */
  openBlockEditorOnAdd?: boolean;
  /** 캔버스 헤더「템플릿 불러오기」로 유형을 적용했을 때 — 저장 API contentTypeId 동기화 */
  onTemplateContentTypeApplied?: (contentTypeId: number) => void;
}>;

export function ContentStudioWorkspace({
  blocks,
  setBlocks,
  canvasFooterActions,
  contentStudioHistoryKey,
  paletteOrderStorageKey = CONTENT_STUDIO_PALETTE_ORDER_STORAGE_KEY,
  localDraftRestoreAvailable,
  onLocalDraftRestoreClick,
  openBlockEditorOnAdd = true,
  onTemplateContentTypeApplied,
}: ContentStudioWorkspaceProps) {
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [activeDrag, setActiveDrag] = useState<Active | null>(null);
  const [paletteCollapsed, setPaletteCollapsed] = useState(false);
  const [canvasFullscreen, setCanvasFullscreen] = useState(false);
  const [publisherPreviewMode, setPublisherPreviewMode] = useState(false);
  const [contentTemplateModalOpen, setContentTemplateModalOpen] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    // 순서 변경 핸들에 포커스한 뒤 Space로 집고 방향키로 옮길 수 있게 한다.
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const resetHistory = useStudioBlocksHistoryStore((s) => s.reset);
  const canUndo = useStudioBlocksHistoryCanUndo();
  const canRedo = useStudioBlocksHistoryCanRedo();

  useEffect(() => {
    resetHistory();
  }, [contentStudioHistoryKey, resetHistory]);

  const setBlocksWithHistory = useCallback(
    (update: SetStateAction<StudioBlock[]>) => {
      setBlocks((prev) => {
        const next = typeof update === 'function' ? (update as (p: StudioBlock[]) => StudioBlock[])(prev) : update;
        useStudioBlocksHistoryStore.getState().commit(prev, next);
        return next;
      });
    },
    [setBlocks],
  );

  const handleUndo = useCallback(() => {
    queueMicrotask(() => {
      setBlocks((prev) => {
        const next = useStudioBlocksHistoryStore.getState().undo(prev);
        return next ?? prev;
      });
    });
  }, [setBlocks]);

  const handleRedo = useCallback(() => {
    queueMicrotask(() => {
      setBlocks((prev) => {
        const next = useStudioBlocksHistoryStore.getState().redo(prev);
        return next ?? prev;
      });
    });
  }, [setBlocks]);

  const knownPaletteTypes = useMemo(() => listBlockDefinitions().map((def) => def.type), []);
  const [paletteOrder, setPaletteOrder] = useState<string[]>(knownPaletteTypes);
  const [paletteSearchQuery, setPaletteSearchQuery] = useState('');
  const isPaletteSearchActive = paletteSearchQuery.trim().length > 0;

  useEffect(() => {
    try {
      const raw = globalThis.localStorage.getItem(paletteOrderStorageKey);
      if (raw == null) {
        setPaletteOrder(knownPaletteTypes);
        return;
      }
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) {
        setPaletteOrder(knownPaletteTypes);
        return;
      }
      const knownSet = new Set(knownPaletteTypes);
      const seen = new Set<string>();
      const deduped: string[] = [];
      for (const v of parsed) {
        if (typeof v !== 'string') continue;
        const t = v;
        if (!knownSet.has(t)) continue;
        if (seen.has(t)) continue;
        seen.add(t);
        deduped.push(t);
      }
      const missing = knownPaletteTypes.filter((t) => !seen.has(t));
      setPaletteOrder([...deduped, ...missing]);
    } catch {
      setPaletteOrder(knownPaletteTypes);
    }
  }, [knownPaletteTypes, paletteOrderStorageKey]);

  useEffect(() => {
    if (isPaletteSearchActive) {
      return;
    }
    try {
      globalThis.localStorage.setItem(paletteOrderStorageKey, JSON.stringify(paletteOrder));
    } catch {
      // ignore
    }
  }, [paletteOrder, isPaletteSearchActive, paletteOrderStorageKey]);

  const editingBlock = useMemo(
    () => (editingBlockId == null ? null : findBlockByIdDeep(blocks, editingBlockId)),
    [blocks, editingBlockId],
  );

  useEffect(() => {
    if (editingBlockId != null && editingBlock == null) {
      setEditingBlockId(null);
    }
  }, [editingBlock, editingBlockId]);

  const setEditingAfterPaletteAdd = (blockId: string) => {
    if (openBlockEditorOnAdd) {
      setEditingBlockId(blockId);
    }
  };

  const handleDuplicateBlock = (blockId: string) => {
    const original = blocks.find((b) => b.id === blockId);
    if (original == null) {
      return;
    }
    const index = blocks.findIndex((b) => b.id === blockId);
    const copy = duplicateStudioBlock(original);
    setBlocksWithHistory((prev) => insertAt(prev, index + 1, copy));
  };

  const handleDeleteBlock = async (blockId: string) => {
    const target = blocks.find((b) => b.id === blockId);
    if (target == null) {
      return;
    }
    const confirmed = await confirmAction(`블록을 삭제하시겠습니까?\n타입: ${target.type}`);
    if (!confirmed) {
      return;
    }
    setBlocksWithHistory((prev) => prev.filter((block) => block.id !== blockId));
    if (editingBlockId === blockId) {
      setEditingBlockId(null);
    }
  };

  const handleRemoveLayoutChild = (layoutId: string, slot: 'left' | 'right', childId: string) => {
    setBlocksWithHistory((prev) => removeLayoutChildFromBlocks(prev, layoutId, slot, childId));
    if (editingBlockId === childId) {
      setEditingBlockId(null);
    }
  };

  const tryGetOverLayoutSlot = (over: NonNullable<DragEndEvent['over']>) => {
    const overData = over.data.current;
    if (overData?.source !== 'layout-slot') return null;
    const layoutId = String(overData.layoutId ?? '');
    const slot = overData.slot === 'left' || overData.slot === 'right' ? overData.slot : null;
    if (!layoutId || slot == null) return null;
    return { layoutId, slot };
  };

  const handleDropToLayoutSlot = (
    active: DragEndEvent['active'],
    over: NonNullable<DragEndEvent['over']>,
  ): boolean => {
    const target = tryGetOverLayoutSlot(over);
    if (!target) return false;
    const { layoutId, slot } = target;

    const activeSource = active.data.current?.source;
    if (activeSource === 'palette') {
      const blockType = active.data.current?.blockType;
      if (typeof blockType !== 'string' || !isStudioBlockType(blockType)) {
        return true;
      }
      const nextBlock = createDefaultBlock(blockType);
      setBlocksWithHistory((prev) => appendLayoutChild(prev, layoutId, slot, nextBlock));
      setEditingAfterPaletteAdd(nextBlock.id);
      return true;
    }
    if (activeSource === 'canvas') {
      const activeId = String(active.id);
      if (activeId === layoutId) return true;
      const moving = blocks.find((b) => b.id === activeId);
      if (moving == null) return true;
      if (blockTreeContainsId(moving, layoutId)) return true;
      setBlocksWithHistory((prev) => appendLayoutChild(prev.filter((b) => b.id !== activeId), layoutId, slot, moving));
      return true;
    }
    if (activeSource === 'layout-child') {
      const fromLayoutId = String(active.data.current?.layoutId ?? '');
      const fromSlot =
        active.data.current?.slot === 'left' || active.data.current?.slot === 'right' ? active.data.current.slot : null;
      const childId = String(active.data.current?.childId ?? '');
      if (!fromLayoutId || fromSlot == null || !childId) return true;
      const movingChild = findBlockByIdDeep(blocks, childId);
      if (movingChild != null && blockTreeContainsId(movingChild, layoutId)) return true;

      setBlocksWithHistory((prev) => {
        const taken = takeLayoutChildFromBlocks(prev, fromLayoutId, fromSlot, childId);
        if (!taken.removed) return prev;
        return insertLayoutChildIntoBlocks(taken.nextBlocks, layoutId, slot, taken.removed, null);
      });
      return true;
    }
    return true;
  };

  const handleDragEndFromLayoutChild = (active: DragEndEvent['active'], over: NonNullable<DragEndEvent['over']>) => {
    const fromLayoutId = String(active.data.current?.layoutId ?? '');
    const fromSlot =
      active.data.current?.slot === 'left' || active.data.current?.slot === 'right' ? active.data.current.slot : null;
    const childId = String(active.data.current?.childId ?? '');
    if (!fromLayoutId || fromSlot == null || !childId) {
      return;
    }

    const overId = String(over.id);
    const overSource = over.data.current?.source;

    // layout-child -> canvas drop zone or root item: move to root list
    if (overId === STUDIO_CANVAS_DROP_ZONE_ID || overSource === 'canvas') {
      const overBlockId = overSource === 'canvas' ? String(over.data.current?.blockId ?? overId) : null;
      setBlocksWithHistory((prev) => {
        const taken = takeLayoutChildFromBlocks(prev, fromLayoutId, fromSlot, childId);
        if (!taken.removed) return prev;
        if (!overBlockId || overBlockId === STUDIO_CANVAS_DROP_ZONE_ID) {
          return [...taken.nextBlocks, taken.removed];
        }
        const overIndex = taken.nextBlocks.findIndex((b) => b.id === overBlockId);
        if (overIndex < 0) return [...taken.nextBlocks, taken.removed];
        return insertAt(taken.nextBlocks, overIndex + 1, taken.removed);
      });
      return;
    }

    // layout-child -> layout-child: reorder/insert within target layout+slot
    if (overSource === 'layout-child') {
      const toLayoutId = String(over.data.current?.layoutId ?? '');
      const toSlot = over.data.current?.slot === 'left' || over.data.current?.slot === 'right' ? over.data.current.slot : null;
      const overChildId = String(over.data.current?.childId ?? '');
      if (!toLayoutId || toSlot == null || !overChildId) return;
      const movingChild = findBlockByIdDeep(blocks, childId);
      if (movingChild != null && blockTreeContainsId(movingChild, toLayoutId)) return;

      setBlocksWithHistory((prev) => {
        const taken = takeLayoutChildFromBlocks(prev, fromLayoutId, fromSlot, childId);
        if (!taken.removed) return prev;
        const targetArr = getLayoutChildArray(taken.nextBlocks, toLayoutId, toSlot);
        const idx = targetArr?.findIndex((c) => c.id === overChildId) ?? -1;
        const insertIndex = idx < 0 ? null : idx;
        return insertLayoutChildIntoBlocks(taken.nextBlocks, toLayoutId, toSlot, taken.removed, insertIndex);
      });
    }
  };

  const handleDragEndFromPalette = (active: DragEndEvent['active'], over: NonNullable<DragEndEvent['over']>) => {
    const overId = String(over.id);
    const blockType = active.data.current?.blockType;
    if (typeof blockType !== 'string' || !isStudioBlockType(blockType)) {
      return;
    }

    // 팔레트 아이템끼리 드래그로 순서 변경(캔버스에 추가하지 않음)
    if (overId.startsWith(PALETTE_ITEM_ID_PREFIX)) {
      const overTypeRaw = overId.slice(PALETTE_ITEM_ID_PREFIX.length);
      if (!isStudioBlockType(overTypeRaw)) {
        return;
      }
      setPaletteOrder((prev) => {
        const oldIndex = prev.indexOf(blockType);
        const newIndex = prev.indexOf(overTypeRaw);
        if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) {
          return prev;
        }
        return arrayMove(prev, oldIndex, newIndex);
      });
      return;
    }

    const nextBlock = createDefaultBlock(blockType);
    const overIndex = blocks.findIndex((b) => b.id === overId);
    if (overId === STUDIO_CANVAS_DROP_ZONE_ID || overIndex < 0) {
      setBlocksWithHistory((prev) => [...prev, nextBlock]);
      setEditingAfterPaletteAdd(nextBlock.id);
      return;
    }
    setBlocksWithHistory((prev) => insertAt(prev, overIndex + 1, nextBlock));
    setEditingAfterPaletteAdd(nextBlock.id);
  };

  const handleDragEndFromCanvas = (active: DragEndEvent['active'], over: NonNullable<DragEndEvent['over']>) => {
    const overId = String(over.id);
    const oldIndex = blocks.findIndex((b) => b.id === String(active.id));
    if (oldIndex < 0) {
      return;
    }
    const newIndex = blocks.findIndex((b) => b.id === overId);
    if (newIndex < 0 || oldIndex === newIndex) {
      return;
    }
    setBlocksWithHistory((prev) => arrayMove(prev, oldIndex, newIndex));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDrag(null);
    const { active, over } = event;
    if (over == null) {
      return;
    }
    const activeSource = active.data.current?.source;
    if (handleDropToLayoutSlot(active, over)) {
      return;
    }

    if (activeSource === 'layout-child') {
      handleDragEndFromLayoutChild(active, over);
      return;
    }

    if (activeSource === 'palette') {
      handleDragEndFromPalette(active, over);
      return;
    }

    if (activeSource !== 'canvas') {
      return;
    }
    handleDragEndFromCanvas(active, over);
  };

  const appendBlock = (type: string) => {
    const nextBlock = createDefaultBlock(type);
    setBlocksWithHistory((prev) => [...prev, nextBlock]);
    setEditingAfterPaletteAdd(nextBlock.id);
  };

  const dndRootKey =
    contentStudioHistoryKey == null ? 'studio-dnd' : `studio-dnd-${String(contentStudioHistoryKey)}`;

  return (
    <>
      <DndContext
        key={dndRootKey}
        sensors={sensors}
        collisionDetection={studioCollisionDetection}
        onDragStart={(event: DragStartEvent) => {
          setActiveDrag(event.active);
        }}
        onDragCancel={() => {
          setActiveDrag(null);
        }}
        onDragEnd={handleDragEnd}
      >
        {canvasFullscreen ? (
          <div className="fixed inset-0 z-50 flex flex-col bg-muted p-4">
            <div className="min-h-0 flex-1 overflow-y-auto">
              <div
                className={cn(
                  'grid min-h-0 h-full flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] gap-4 xl:grid-rows-1',
                  paletteCollapsed
                    ? 'xl:grid-cols-[2.75rem_minmax(0,1fr)]'
                    : 'xl:grid-cols-[18rem_minmax(0,1fr)]',
                )}
              >
                <div className="min-h-0 min-w-0 max-xl:max-h-[15rem] max-xl:overflow-y-auto">
                  {paletteCollapsed ? (
                    <div className="flex min-h-0 h-full flex-col">
                      <StudioPaletteExpandRail
                        onExpand={() => {
                          setPaletteCollapsed(false);
                        }}
                      />
                    </div>
                  ) : (
                    <div className="flex min-h-0 h-full flex-col">
                      <BlockPalette
                        paletteOrder={paletteOrder}
                        searchQuery={paletteSearchQuery}
                        onSearchQueryChange={setPaletteSearchQuery}
                        onAddBlock={appendBlock}
                        onCollapse={() => {
                          setPaletteCollapsed(true);
                        }}
                      />
                    </div>
                  )}
                </div>
                <StudioCanvas
                  blocks={blocks}
                  footerActions={canvasFooterActions}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  canUndo={canUndo}
                  canRedo={canRedo}
                  localDraftRestoreAvailable={localDraftRestoreAvailable}
                  onLocalDraftRestoreClick={onLocalDraftRestoreClick}
                  onEditBlock={(blockId) => {
                    setEditingBlockId(blockId);
                  }}
                  onDeleteBlock={(blockId) => {
                    void handleDeleteBlock(blockId);
                  }}
                  onDuplicateBlock={handleDuplicateBlock}
                  onRemoveLayoutChild={handleRemoveLayoutChild}
                  fullscreen
                  onToggleFullscreen={() => {
                    setCanvasFullscreen(false);
                    setPublisherPreviewMode(false);
                  }}
                  publisherPreview={publisherPreviewMode}
                  showPublisherPreviewToggle
                  onTogglePublisherPreview={() => {
                    setPublisherPreviewMode((v) => !v);
                  }}
                  showFullscreenToggle
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="flex h-full min-h-0 flex-1 flex-col">
            <div
              className={cn(
                'grid h-full min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] gap-4 xl:grid-rows-1',
                paletteCollapsed ? 'xl:grid-cols-[2.75rem_minmax(0,1fr)]' : 'xl:grid-cols-[18rem_minmax(0,1fr)]',
              )}
            >
              <div className="flex min-h-0 min-w-0 flex-col overflow-y-auto max-xl:max-h-[15rem] xl:max-h-full">
                <div className={cn('flex min-h-0 flex-1 flex-col', paletteCollapsed && 'hidden')}>
                  <BlockPalette
                    paletteOrder={paletteOrder}
                    searchQuery={paletteSearchQuery}
                    onSearchQueryChange={setPaletteSearchQuery}
                    onAddBlock={appendBlock}
                    onCollapse={() => {
                      setPaletteCollapsed(true);
                    }}
                  />
                </div>
                {paletteCollapsed ? (
                  <div className="min-h-0 flex-1">
                    <StudioPaletteExpandRail
                      onExpand={() => {
                        setPaletteCollapsed(false);
                      }}
                    />
                  </div>
                ) : null}
              </div>
              <div className="flex h-full min-h-0 min-w-0 flex-col max-xl:min-h-[34rem]">
                <StudioCanvas
                  blocks={blocks}
                  footerActions={canvasFooterActions}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  canUndo={canUndo}
                  canRedo={canRedo}
                  localDraftRestoreAvailable={localDraftRestoreAvailable}
                  onLocalDraftRestoreClick={onLocalDraftRestoreClick}
                  onOpenContentTemplateModal={() => {
                    setContentTemplateModalOpen(true);
                  }}
                  onEditBlock={(blockId) => {
                    setEditingBlockId(blockId);
                  }}
                  onDeleteBlock={(blockId) => {
                    void handleDeleteBlock(blockId);
                  }}
                  onDuplicateBlock={handleDuplicateBlock}
                  onRemoveLayoutChild={handleRemoveLayoutChild}
                  onToggleFullscreen={() => {
                    setCanvasFullscreen(true);
                    setPublisherPreviewMode(false);
                  }}
                  publisherPreview={publisherPreviewMode}
                  showPublisherPreviewToggle
                  onTogglePublisherPreview={() => {
                    setPublisherPreviewMode((v) => !v);
                  }}
                />
              </div>
            </div>
          </div>
        )}
        <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.18, 0.67, 0.6, 1)' }}>
          {activeDrag ? <StudioDragOverlayPreview active={activeDrag} blocks={blocks} /> : null}
        </DragOverlay>
      </DndContext>

      <BlockEditorModal
        open={editingBlock != null}
        block={editingBlock}
        onClose={() => {
          setEditingBlockId(null);
        }}
        onSave={(nextBlock) => {
          setBlocksWithHistory((prev) => replaceBlockByIdDeep(prev, nextBlock.id, nextBlock));
        }}
      />
      <ContentTemplateLoadModal
        open={contentTemplateModalOpen}
        onClose={() => {
          setContentTemplateModalOpen(false);
        }}
        currentBlockCount={blocks.length}
        onApplyBlocks={(next) => {
          setBlocksWithHistory(next);
        }}
        onAppliedContentTypeId={onTemplateContentTypeApplied}
      />
    </>
  );
}
