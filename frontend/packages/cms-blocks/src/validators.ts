import { newBlockId } from './content/new-block-id';
import { isRecord } from './shared/guards';
import { isStudioBlockType, parseSerializedBlock } from './registry';
import type { StudioBlock } from './types';

export const STUDIO_BLOCKS_METADATA_KEY = 'blocks';

type ParseResult = Readonly<{
  blocks: StudioBlock[];
  ignoredCount: number;
}>;

/**
 * 레이아웃 자식까지 포함해 id 중복을 새 id로 교체한다.
 * 중복 id가 남으면 편집 저장 시 같은 id 블록이 함께 바뀌고 캔버스 키가 충돌한다.
 */
function dedupeBlockIdsDeep(blocks: StudioBlock[], seen: Set<string>): StudioBlock[] {
  return blocks.map((block) => {
    let next = block;
    if (seen.has(block.id)) {
      next = { ...block, id: newBlockId() };
    }
    seen.add(next.id);
    if (next.type === 'LAYOUT_ROW' && isRecord(next.data) && isRecord(next.data.columns)) {
      const columns = next.data.columns as Record<string, unknown>;
      const left = Array.isArray(columns.left) ? (columns.left as StudioBlock[]) : [];
      const right = Array.isArray(columns.right) ? (columns.right as StudioBlock[]) : [];
      next = {
        ...next,
        data: {
          ...next.data,
          columns: {
            left: dedupeBlockIdsDeep(left, seen),
            right: dedupeBlockIdsDeep(right, seen),
          },
        },
      };
    }
    return next;
  });
}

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
  let ignoredCount = 0;
  for (const item of rawBlocks) {
    const parsed = parseSerializedBlock(item);
    if (parsed == null) {
      ignoredCount += 1;
      continue;
    }
    blocks.push(parsed);
  }
  return { blocks: dedupeBlockIdsDeep(blocks, new Set<string>()), ignoredCount };
}

/**
 * 저장 형식 보강(재귀):
 * - QUOTE: 공개·GEO 소비자가 읽는 text 필드를 quote와 함께 둔다.
 * - LAYOUT_ROW: 스튜디오 columns와 함께 공개·GEO 소비자가 읽는
 *   children(좌/우 인터리브)을 둔다. 없으면 저장 후 공개 화면에서 자식이 사라진다.
 */
function toMetadataBlock(block: StudioBlock): StudioBlock {
  const data: any = block.data as any;
  if (block.type === 'QUOTE') {
    return {
      ...block,
      data: {
        ...(isRecord(data) ? data : {}),
        text: typeof data?.quote === 'string' ? data.quote : '',
      },
    };
  }
  if (block.type === 'LAYOUT_ROW' && isRecord(data) && isRecord(data.columns)) {
    const columns = data.columns as Record<string, unknown>;
    const left = (Array.isArray(columns.left) ? columns.left : []) as StudioBlock[];
    const right = (Array.isArray(columns.right) ? columns.right : []) as StudioBlock[];
    const nextLeft = left.map(toMetadataBlock);
    const nextRight = right.map(toMetadataBlock);
    const children: StudioBlock[] = [];
    const max = Math.max(nextLeft.length, nextRight.length);
    for (let i = 0; i < max; i += 1) {
      const l = nextLeft.at(i);
      const r = nextRight.at(i);
      if (l !== undefined) children.push(l);
      if (r !== undefined) children.push(r);
    }
    return {
      ...block,
      data: {
        ...data,
        columns: { left: nextLeft, right: nextRight },
        children,
      },
    };
  }
  return block;
}

export function withStudioBlocksInMetadata(
  prevMetadata: Record<string, unknown> | null | undefined,
  blocks: readonly StudioBlock[],
): Record<string, unknown> {
  const base = isRecord(prevMetadata) ? prevMetadata : {};
  const nextBase = { ...base };
  delete nextBase.studioBlocks;
  const baseBlocks = Array.isArray(base.blocks) ? base.blocks : [];
  const metadataBlocks = blocks.map(toMetadataBlock);
  // 스튜디오가 모르는 블록은 원래 자리를 유지한다(저장할 때마다 맨 앞으로 이동 방지).
  // 기존 스튜디오 블록 자리에는 새 블록을 순서대로 채우고, 남는 새 블록은 뒤에 붙인다.
  const merged: unknown[] = [];
  let cursor = 0;
  for (const item of baseBlocks) {
    const isStudioItem =
      isRecord(item) && typeof item.type === 'string' && isStudioBlockType(item.type);
    if (!isStudioItem) {
      merged.push(item);
      continue;
    }
    const replacement = metadataBlocks.at(cursor);
    if (replacement !== undefined) {
      merged.push(replacement);
      cursor += 1;
    }
  }
  for (const rest of metadataBlocks.slice(cursor)) {
    merged.push(rest);
  }
  return {
    ...nextBase,
    blocks: merged,
  };
}
