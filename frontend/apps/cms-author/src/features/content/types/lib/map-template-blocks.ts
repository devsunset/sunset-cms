import type { ContentTypesBlockResponse } from '@/features/content/types/types';

import { duplicateStudioBlock, parseSerializedBlock, type StudioBlock } from '@sunset/cms-blocks';

/** DB 템플릿 행 → 스튜디오 블록(새 id 부여). */
export function templateBlocksToStudioBlocks(rows: readonly ContentTypesBlockResponse[]): StudioBlock[] {
  return [...rows]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((row) => {
      const parsed = parseSerializedBlock({
        type: row.blockType,
        data: row.blockData,
      });
      if (parsed === null) {
        return null;
      }
      return duplicateStudioBlock(parsed);
    })
    .filter((b): b is StudioBlock => {
      return b !== null;
    });
}

export function studioBlocksToTemplateWrites(blocks: readonly StudioBlock[]): {
  sortOrder: number;
  blockType: string;
  blockData: Record<string, unknown>;
}[] {
  return blocks.map((b, index) => ({
    sortOrder: index + 1,
    blockType: b.type,
    blockData: structuredClone(b.data) as Record<string, unknown>,
  }));
}
