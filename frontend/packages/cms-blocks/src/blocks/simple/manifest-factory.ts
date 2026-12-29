import type { BlockManifest } from '../../manifest';
import { getSimpleBlockDefinition, parseSimpleBlockData, validateSimpleBlockData } from './definitions';

/** 단순 블록 manifest 단일 생성 경로. 블록별 폴더는 이 팩토리 호출 한 줄만 둔다. */
export function createSimpleBlockManifest(type: string): BlockManifest {
  const def = getSimpleBlockDefinition(type);
  return {
    type: def.type,
    label: def.label,
    description: def.description,
    createContentPlaceholder: ({ id }) => ({ id, type: def.type, data: { ...def.defaults } }),
    diffSignature: (block) => block,
    parseContentBlock: ({ id, data }) => ({ id, type: def.type, data: parseSimpleBlockData(type, data) }),
    views: {
      loadServer: async () => {
        const mod = await import('./View');
        return mod.createSimpleBlockServerView(type);
      },
      loadClient: async () => {
        const mod = await import('./View');
        return mod.createSimpleBlockServerView(type);
      },
    },
    studio: {
      defaultData: () => ({ ...def.defaults }),
      parseData: (input: unknown) => parseSimpleBlockData(type, input),
      validateData: (data: unknown) => validateSimpleBlockData(type, data),
      summarize: (block: { data: Record<string, string> }) => {
        const first = Object.values(block.data).find((v) => typeof v === 'string' && v.trim().length > 0);
        return first == null ? `(${def.label} 비어 있음)` : first.trim().split('\n')[0].slice(0, 56);
      },
      loadView: async () => {
        const mod = await import('./View');
        return mod.createSimpleBlockView(type);
      },
      loadEditor: async () => {
        const mod = await import('./Editor');
        return mod.createSimpleBlockEditor(type);
      },
      duplicate: ({ block, createId }: { block: { data: unknown }; createId: () => string }) => ({
        id: createId(), type: def.type, data: structuredClone(block.data),
      }),
      toContentBlockForPreview: ({ block }: { block: { id: string; data: unknown } }) => ({
        id: block.id, type: def.type, data: parseSimpleBlockData(type, block.data),
      }),
      placeholderData: () => ({ ...def.defaults }),
    },
  } as BlockManifest;
}
