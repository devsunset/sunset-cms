import type { AnyContentBlock } from '@sunset/cms-blocks';
import { filterNonStudioCanvasBlocks, parseBlocksFromMetadata } from '@sunset/cms-blocks';

export function parseCanvasBlocksExcludingStudio(
  metadata: Record<string, unknown> | null | undefined,
): AnyContentBlock[] {
  const parsed = parseBlocksFromMetadata(metadata);
  if (parsed == null) {
    return [];
  }
  return filterNonStudioCanvasBlocks(parsed);
}
