import type { BlockManifest } from '../../manifest';
import { headingBlockDefinition } from './index';

export const manifest: BlockManifest = {
  type: headingBlockDefinition.type,
  label: headingBlockDefinition.label,
  description: headingBlockDefinition.description,
  createContentPlaceholder: ({ id }) => ({
    id,
    type: 'HEADING',
    data: { level: 2, text: '제목' },
  }),
  diffSignature: (block) => block,
  parseContentBlock: ({ id, data }) => {
    const levelRaw = data.level;
    const level = levelRaw === 2 || levelRaw === 3 || levelRaw === 4 ? levelRaw : 2;
    const text = typeof data.text === 'string' ? data.text : '';
    const align =
      data.align === 'center' || data.align === 'right' ? data.align : 'left';
    const variant = data.variant === 'accent' ? 'accent' : 'default';
    return { id, type: 'HEADING', data: { level, text, align, variant } };
  },
  views: {
    loadServer: async () => {
      const mod = await import('./View');
      return mod.HeadingServerView;
    },
    loadClient: async () => {
      const mod = await import('./View');
      return mod.HeadingServerView;
    },
  },
  studio: {
    defaultData: headingBlockDefinition.defaultData,
    parseData: headingBlockDefinition.parseData,
    summarize: headingBlockDefinition.summarize as any,
    validateData: headingBlockDefinition.validateData as any,
    editorModalSize: headingBlockDefinition.editorModalSize,
    loadView: headingBlockDefinition.loadView,
    loadEditor: headingBlockDefinition.loadEditor,
    duplicate: ({ block, createId }) => ({ id: createId(), type: 'HEADING', data: structuredClone(block.data) }),
    toContentBlockForPreview: ({ block }) => ({
      id: block.id,
      type: 'HEADING',
      data: { level: block.data.level, text: block.data.text, align: block.data.align, variant: block.data.variant },
    }),
    placeholderData: () => ({ text: '제목', level: 2, align: 'left', variant: 'default' }),
  },
};

