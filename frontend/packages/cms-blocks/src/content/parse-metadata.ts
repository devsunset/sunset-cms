import { getBlockManifest } from '../generated/manifests';
import type { AnyContentBlock, ContentParseContext } from '../manifest';
import { isRecord } from '../shared/guards';
import { newBlockId } from './new-block-id';

function createParseContext(): ContentParseContext {
  const ctx: ContentParseContext = {
    parseChild: (raw: unknown) => parseOneBlock(raw, ctx),
    newBlockId,
  };
  return ctx;
}

function parseOneBlock(raw: unknown, ctx: ContentParseContext): AnyContentBlock | null {
  if (!isRecord(raw)) {
    return null;
  }
  const id = typeof raw.id === 'string' && raw.id.trim().length > 0 ? raw.id : ctx.newBlockId();
  const type = raw.type;
  const data = raw.data;
  if (typeof type !== 'string' || !isRecord(data)) {
    return null;
  }
  const manifest = getBlockManifest(type);
  if (manifest == null) {
    return null;
  }
  return manifest.parseContentBlock({ id, data, ctx });
}

/** Parse `metadata.blocks` into blocks; drops invalid/unknown entries. */
export function parseBlocksFromMetadata(metadata: unknown): AnyContentBlock[] | null {
  if (!isRecord(metadata)) {
    return null;
  }
  const blocksRaw = metadata.blocks;
  if (!Array.isArray(blocksRaw)) {
    return null;
  }
  const ctx = createParseContext();
  const out: AnyContentBlock[] = [];
  for (const item of blocksRaw) {
    const block = parseOneBlock(item, ctx);
    if (block) {
      out.push(block);
    }
  }
  return out.length > 0 ? out : null;
}

