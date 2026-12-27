import { getBlockManifest } from './generated/manifests';
import type { AnyContentBlock, AnyStudioBlock } from './manifest';

export function studioBlockToContentBlockForPreview(b: AnyStudioBlock): AnyContentBlock {
  const m = getBlockManifest(b.type);
  const studio = m?.studio;
  if (!studio) {
    return { id: b.id, type: b.type, data: b.data };
  }
  return studio.toContentBlockForPreview({
    block: b as any,
    toChild: (child: AnyStudioBlock) => studioBlockToContentBlockForPreview(child),
  });
}

/** Studio 블록 → publish/preview용 스냅샷 */
export function studioBlocksToContentBlocksForPreview(blocks: readonly AnyStudioBlock[]): AnyContentBlock[] {
  return blocks.map((b) => studioBlockToContentBlockForPreview(b));
}

/** Studio가 metadata.blocks에서 관리하는 타입 — 병합 시 캔버스에서 제외 */
export function filterNonStudioCanvasBlocks(blocks: readonly AnyContentBlock[]): AnyContentBlock[] {
  return blocks.filter((block) => {
    const m = getBlockManifest(block.type);
    return m?.studio == null;
  });
}

