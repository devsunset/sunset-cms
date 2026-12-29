import type { BlockManifest } from '../../manifest';
import { richTextBlockDefinition } from './index';

export const manifest: BlockManifest = {
  type: richTextBlockDefinition.type,
  label: richTextBlockDefinition.label,
  description: richTextBlockDefinition.description,
  createContentPlaceholder: ({ id }) => ({
    id,
    type: 'RICH_TEXT',
    data: { html: '<p>본문</p>' },
  }),
  diffSignature: (block) => block,
  parseContentBlock: ({ id, data }) => {
    const html = typeof data.html === 'string' ? data.html : '';
    return { id, type: 'RICH_TEXT', data: { html } };
  },
  views: {
    loadServer: async () => {
      const mod = await import('./View');
      return mod.RichTextServerView;
    },
    loadClient: async () => {
      const mod = await import('./View');
      return mod.RichTextServerView;
    },
  },
  studio: {
    defaultData: richTextBlockDefinition.defaultData,
    parseData: richTextBlockDefinition.parseData,
    summarize: richTextBlockDefinition.summarize as any,
    validateData: richTextBlockDefinition.validateData as any,
    editorModalSize: richTextBlockDefinition.editorModalSize,
    loadView: richTextBlockDefinition.loadView,
    loadEditor: richTextBlockDefinition.loadEditor,
    duplicate: ({ block, createId }) => ({ id: createId(), type: 'RICH_TEXT', data: structuredClone(block.data) }),
    toContentBlockForPreview: ({ block }) => ({ id: block.id, type: 'RICH_TEXT', data: { html: block.data.html } }),
    placeholderData: () => ({ html: '<p>본문</p>' }),
  },
};

