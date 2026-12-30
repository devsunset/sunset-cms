import { setParseStudioBlockChild } from './blocks/layout/parse-layout-data';
import { BLOCK_MANIFESTS, getBlockManifest } from './generated/manifests';
import { isRecord } from './shared/guards';
import type { AnyStudioBlock, BlockManifest, StudioDefinition } from './manifest';
import type { BlockDefinition } from './types';

/** 팔레트·캔버스 메타: manifest 루트(type/label/description) + studio + 아이콘 */
export type StudioRegistryBlock = BlockDefinition<string, unknown> & StudioDefinition<unknown>;

const ICON_BY_BLOCK_TYPE: Readonly<Partial<Record<string, BlockDefinition['icon']>>> = {
  HEADING: 'heading',
  IMAGE: 'image',
  LAYOUT_ROW: 'layout',
  QUOTE: 'quote',
  RICH_TEXT: 'richText',
  GALLERY: 'gallery', VIDEO: 'video', TABLE: 'table', LIST: 'list', CTA: 'cta',
  CARD: 'card', ACCORDION: 'accordion', TABS: 'tabs', DIVIDER: 'divider',
  CODE: 'code', FILE_DOWNLOAD: 'file', BANNER: 'banner',
  QUICK_LINKS: 'quickLinks', STATS: 'stats', NOTICE_LIST: 'noticeList',
  TITLE_BANNER: 'titleBanner',
};

function mergeManifestAndStudio(
  m: BlockManifest & { readonly studio: StudioDefinition<unknown> },
): StudioRegistryBlock {
  const icon = ICON_BY_BLOCK_TYPE[m.type] ?? 'richText';
  return {
    ...m.studio,
    type: m.type,
    label: m.label,
    description: m.description,
    icon,
  };
}

function listStudioManifests(): ReadonlyArray<BlockManifest & { readonly studio: StudioDefinition<unknown> }> {
  return (BLOCK_MANIFESTS as readonly BlockManifest[]).filter(
    (m): m is BlockManifest & { readonly studio: StudioDefinition<unknown> } => m.studio != null,
  );
}

function createBlockId() {
  return `sb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function listBlockDefinitions(): readonly StudioRegistryBlock[] {
  return listStudioManifests().map(mergeManifestAndStudio);
}

export function getBlockDefinition(type: string): StudioRegistryBlock | null {
  const m = getBlockManifest(type);
  if (m?.studio == null) {
    return null;
  }
  return mergeManifestAndStudio(m as BlockManifest & { readonly studio: StudioDefinition<unknown> });
}

export function isStudioBlockType(type: string): boolean {
  const m = getBlockManifest(type);
  return m?.studio != null;
}

export function createDefaultBlock(type: string): AnyStudioBlock {
  const definition = getBlockDefinition(type);
  if (definition == null) {
    throw new Error(`Unknown block type: ${type}`);
  }
  return {
    id: createBlockId(),
    type,
    data: definition.defaultData(),
  };
}

/** 동일 타입·내용으로 새 id를 부여한 블록(캔버스 복제용). data는 원본과 참조를 공유하지 않음. */
export function duplicateStudioBlock(block: AnyStudioBlock): AnyStudioBlock {
  const definition = getBlockDefinition(block.type);
  if (definition?.duplicate == null) {
    return { id: createBlockId(), type: block.type, data: structuredClone(block.data) };
  }
  return definition.duplicate({
    block,
    createId: createBlockId,
    duplicateChild: (child: AnyStudioBlock) => duplicateStudioBlock(child),
  });
}

export function parseSerializedBlock(raw: unknown): AnyStudioBlock | null {
  if (!isRecord(raw)) {
    return null;
  }
  const type = typeof raw.type === 'string' ? raw.type : '';
  if (!isStudioBlockType(type)) {
    return null;
  }
  const id = typeof raw.id === 'string' && raw.id.trim().length > 0 ? raw.id : createBlockId();
  const definition = getBlockDefinition(type);
  if (definition == null) {
    return null;
  }
  return {
    id,
    type,
    data: definition.parseData(raw.data),
  };
}

export function replaceBlockData(block: AnyStudioBlock, input: unknown): AnyStudioBlock {
  const definition = getBlockDefinition(block.type);
  if (definition == null) {
    return block;
  }
  return {
    ...block,
    data: definition.parseData(input),
  };
}

setParseStudioBlockChild(parseSerializedBlock);
