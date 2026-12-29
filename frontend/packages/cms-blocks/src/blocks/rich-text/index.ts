import { isBlankRichTextHtml } from '../../shared/validation';
import type { BlockDefinition, RichTextBlockData } from '../../types';

const DEFAULT_RICH: RichTextBlockData = { html: '' };

function parseRichTextData(input: unknown): RichTextBlockData {
  if (input == null || typeof input !== 'object' || Array.isArray(input)) {
    return DEFAULT_RICH;
  }
  const raw = input as Record<string, unknown>;
  const html = typeof raw.html === 'string' ? raw.html : '';
  return { html };
}

export const richTextBlockDefinition: BlockDefinition<'RICH_TEXT', RichTextBlockData> = {
  type: 'RICH_TEXT',
  label: '본문',
  description: '서식 있는 본문 텍스트',
  icon: 'richText',
  editorModalSize: 'lg',
  defaultData: () => ({ ...DEFAULT_RICH }),
  parseData: parseRichTextData,
  summarize: (block) => {
    const plain = block.data.html
      .replaceAll(/<[^>]+>/g, ' ')
      .replaceAll(/\s+/g, ' ')
      .trim();
    if (plain.length === 0) {
      return '(본문 없음)';
    }
    return plain.length > 56 ? `${plain.slice(0, 56)}…` : plain;
  },
  validateData: (data) =>
    isBlankRichTextHtml(data.html) ? '본문을 입력하세요.' : null,
  loadView: async () => {
    const mod = await import('./View');
    return mod.RichTextBlockView;
  },
  loadEditor: async () => {
    const mod = await import('./Editor');
    return mod.RichTextBlockEditor;
  },
};
