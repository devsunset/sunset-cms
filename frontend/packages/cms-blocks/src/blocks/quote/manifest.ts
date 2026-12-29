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
    // 에디터·기본 템플릿 시드는 quote, 미리보기 변환본은 text를 쓴다. 둘 다 받는다.
    let text = '';
    if (typeof data.quote === 'string' && data.quote.trim().length > 0) {
      text = data.quote;
    } else if (typeof data.text === 'string') {
      text = data.text;
    }
    const cite = typeof data.cite === 'string' ? data.cite : undefined;
    const align = data.align === 'center' ? 'center' : 'left';
    const variant = data.variant === 'emphasis' ? 'emphasis' : 'default';
    return { id, type: 'QUOTE', data: { text, cite, align, variant } };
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
    validateData: quoteBlockDefinition.validateData as any,
    editorModalSize: quoteBlockDefinition.editorModalSize,
    loadView: quoteBlockDefinition.loadView,
    loadEditor: quoteBlockDefinition.loadEditor,
    duplicate: ({ block, createId }) => ({ id: createId(), type: 'QUOTE', data: structuredClone(block.data) }),
    toContentBlockForPreview: ({ block }) => {
      const cite = block.data.cite.trim();
      return {
        id: block.id,
        type: 'QUOTE',
        data: {
          text: block.data.quote,
          quote: block.data.quote,
          align: block.data.align,
          variant: block.data.variant,
          ...(cite.length > 0 ? { cite } : {}),
        },
      };
    },
    placeholderData: () => ({ quote: '인용문', cite: '출처', align: 'left', variant: 'default' }),
  },
};

