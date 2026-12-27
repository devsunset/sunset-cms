import { type AnyContentBlock,getBlockManifest } from '@sunset/cms-blocks';

export type LiveBlockDiffStatus = 'unchanged' | 'modified' | 'removed_in_revision';
export type RevisionBlockDiffStatus = 'unchanged' | 'modified' | 'added_in_revision';

function blockContentSignature(block: AnyContentBlock): string {
  const m = getBlockManifest(block.type);
  const sig = m ? m.diffSignature(block) : { type: block.type, data: block.data };
  return JSON.stringify(sig);
}

/** 트리 전체를 평탄화해 id 기준 비교에 사용한다. */
export function flattenContentBlocks(blocks: readonly AnyContentBlock[]): AnyContentBlock[] {
  const out: AnyContentBlock[] = [];
  for (const block of blocks) {
    out.push(block);
    if (block.type === 'LAYOUT_ROW') {
      const children = (block.data as any)?.children;
      if (Array.isArray(children)) {
        out.push(...flattenContentBlocks(children));
      }
    }
  }
  return out;
}

export function buildLiveAndRevisionDiffMaps(
  liveBlocks: readonly AnyContentBlock[],
  revisionBlocks: readonly AnyContentBlock[],
): Readonly<{
  live: ReadonlyMap<string, LiveBlockDiffStatus>;
  revision: ReadonlyMap<string, RevisionBlockDiffStatus>;
}> {
  const liveFlat = flattenContentBlocks(liveBlocks);
  const revFlat = flattenContentBlocks(revisionBlocks);
  const revById = new Map<string, AnyContentBlock>();
  for (const b of revFlat) {
    revById.set(b.id, b);
  }
  const liveById = new Map<string, AnyContentBlock>();
  for (const b of liveFlat) {
    liveById.set(b.id, b);
  }

  const liveMap = new Map<string, LiveBlockDiffStatus>();
  for (const b of liveFlat) {
    const other = revById.get(b.id);
    if (other == null) {
      liveMap.set(b.id, 'removed_in_revision');
    } else if (blockContentSignature(b) === blockContentSignature(other)) {
      liveMap.set(b.id, 'unchanged');
    } else {
      liveMap.set(b.id, 'modified');
    }
  }

  const revisionMap = new Map<string, RevisionBlockDiffStatus>();
  for (const b of revFlat) {
    const other = liveById.get(b.id);
    if (other == null) {
      revisionMap.set(b.id, 'added_in_revision');
    } else if (blockContentSignature(b) === blockContentSignature(other)) {
      revisionMap.set(b.id, 'unchanged');
    } else {
      revisionMap.set(b.id, 'modified');
    }
  }

  return { live: liveMap, revision: revisionMap };
}

/** RICH_TEXT 블록 id → 원본 html (sanitize 전). Diff micro 비교용. */
export function mapRichTextHtmlByBlockId(blocks: readonly AnyContentBlock[]): ReadonlyMap<string, string> {
  const m = new Map<string, string>();
  for (const block of flattenContentBlocks(blocks)) {
    if (block.type === 'RICH_TEXT') {
      const html = (block.data as any)?.html;
      if (typeof html === 'string') {
        m.set(block.id, html);
      }
    }
  }
  return m;
}
