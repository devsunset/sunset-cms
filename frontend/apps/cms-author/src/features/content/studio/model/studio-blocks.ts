import type { AnyStudioBlock } from '@sunset/cms-blocks';

export const STUDIO_CANVAS_DROP_ZONE_ID = 'studio-canvas-drop-zone';

export type LayoutSlot = 'left' | 'right';

const LAYOUT_SLOT_PREFIX = 'layout-slot:';
const LAYOUT_CHILD_PREFIX = 'layout-child:';

export function layoutSlotDroppableId(layoutId: string, slot: LayoutSlot): string {
  return `${LAYOUT_SLOT_PREFIX}${layoutId}:${slot}`;
}

export function parseLayoutSlotDroppableId(id: string): { layoutId: string; slot: LayoutSlot } | null {
  if (!id.startsWith(LAYOUT_SLOT_PREFIX)) return null;
  const rest = id.slice(LAYOUT_SLOT_PREFIX.length);
  const [layoutId, slotRaw] = rest.split(':');
  if (!layoutId) return null;
  if (slotRaw !== 'left' && slotRaw !== 'right') return null;
  return { layoutId, slot: slotRaw };
}

export function layoutChildSortableId(layoutId: string, slot: LayoutSlot, childId: string): string {
  return `${LAYOUT_CHILD_PREFIX}${layoutId}:${slot}:${childId}`;
}

/** 캔버스 블록 루트 DOM id (`scrollIntoView` · 아웃라인 이동용) */
export function studioBlockElementId(blockId: string): string {
  return `studio-block-${blockId}`;
}

export type StudioSerializedBlock = AnyStudioBlock;

