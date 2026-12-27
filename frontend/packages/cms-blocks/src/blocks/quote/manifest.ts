import type { BlockManifest } from '../../manifest';
import { quoteBlockDefinition } from './index';

export const manifest: BlockManifest = {
  type: quoteBlockDefinition.type,
  label: quoteBlockDefinition.label,
  description: quoteBlockDefinition.description,
  createContentPlaceholder: ({ id }) => ({
    id,
    type: 'QUOTE',
    data: { text: '인용문', cite: '출처' },
  }),
  diffSignature: (block) => block,
  parseContentBlock: ({ id, data }) => {
    const text = typeof data.text === 'string' ? data.text : '';
    const cite = typeof data.cite === 'string' ? data.cite : undefined;
    return { id, type: 'QUOTE', data: { text, cite } };
  },
  views: {
    loadServer: async () => {
      const mod = await import('./View');
      return mod.QuoteServerView;
    },
    loadClient: async () => {
      const mod = await import('./View');
      return mod.QuoteServerView;
    },
  },
  studio: {
    defaultData: quoteBlockDefinition.defaultData,
    parseData: quoteBlockDefinition.parseData,
    summarize: quoteBlockDefinition.summarize as any,
    editorModalSize: quoteBlockDefinition.editorModalSize,
    loadView: quoteBlockDefinition.loadView,
    loadEditor: quoteBlockDefinition.loadEditor,
    duplicate: ({ block, createId }) => ({ id: createId(), type: 'QUOTE', data: structuredClone(block.data) }),
    toContentBlockForPreview: ({ block }) => {
      const cite = block.data.cite.trim();
      return {
        id: block.id,
        type: 'QUOTE',
        data: { text: block.data.quote, ...(cite.length > 0 ? { cite } : {}) },
      };
    },
    placeholderData: () => ({ quote: '인용문', cite: '출처', align: 'left', variant: 'default' }),
  },
};

