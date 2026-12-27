import { isRecord } from './shared/guards';
import { isStudioBlockType, parseSerializedBlock } from './registry';
import type { StudioBlock } from './types';

export const STUDIO_BLOCKS_METADATA_KEY = 'blocks';

type ParseResult = Readonly<{
  blocks: StudioBlock[];
  ignoredCount: number;
}>;

export function parseStudioBlocksFromMetadata(
  metadata: Record<string, unknown> | null | undefined,
): ParseResult {
  if (!isRecord(metadata)) {
    return { blocks: [], ignoredCount: 0 };
  }
  const blocksCandidate = metadata.blocks;
  const legacyBlocksCandidate = metadata.studioBlocks;
  const rawBlocks = Array.isArray(blocksCandidate)
    ? blocksCandidate
    : legacyBlocksCandidate;
  if (!Array.isArray(rawBlocks)) {
    return { blocks: [], ignoredCount: 0 };
  }

  const blocks: StudioBlock[] = [];
  const seenIds = new Set<string>();
  let ignoredCount = 0;
  for (const item of rawBlocks) {
    const parsed = parseSerializedBlock(item);
    if (parsed == null) {
      ignoredCount += 1;
      continue;
    }
    if (seenIds.has(parsed.id)) {
      ignoredCount += 1;
      continue;
    }
    seenIds.add(parsed.id);
    blocks.push(parsed);
  }
  return { blocks, ignoredCount };
}

export function withStudioBlocksInMetadata(
  prevMetadata: Record<string, unknown> | null | undefined,
  blocks: readonly StudioBlock[],
): Record<string, unknown> {
  const base = isRecord(prevMetadata) ? prevMetadata : {};
  const nextBase = { ...base };
  delete nextBase.studioBlocks;
  const baseBlocks = Array.isArray(base.blocks) ? base.blocks : [];
  const preservedNonStudioBlocks = baseBlocks.filter((item) => {
    if (!isRecord(item)) {
      return true;
    }
    const rawType = item.type;
    if (typeof rawType !== 'string') {
      return true;
    }
    return !isStudioBlockType(rawType);
  });
  const metadataBlocks = blocks.map((block) => {
    if (block.type !== 'QUOTE') {
      return block;
    }
    const data: any = block.data as any;
    return {
      ...block,
      data: {
        ...(isRecord(data) ? data : {}),
        text: typeof data?.quote === 'string' ? data.quote : '',
      },
    };
  });
  return {
    ...nextBase,
    blocks: [...preservedNonStudioBlocks, ...metadataBlocks],
  };
}

