import type { BlockDefinition, QuoteBlockData } from '../../types';

const DEFAULT_QUOTE: QuoteBlockData = {
  quote: '새 인용문',
  cite: '',
  align: 'left',
  variant: 'default',
};

function parseQuoteData(input: unknown): QuoteBlockData {
  if (input == null || typeof input !== 'object' || Array.isArray(input)) {
    return DEFAULT_QUOTE;
  }
  const raw = input as Record<string, unknown>;
  /** 빈 문자열·IME 조합 유지. quote 우선, 레거시 text(문자열만) 폴백 */
  let quote: string;
  if (typeof raw.quote === 'string') {
    quote = raw.quote;
  } else if (typeof raw.text === 'string') {
    quote = raw.text;
  } else {
    quote = DEFAULT_QUOTE.quote;
  }
  const cite = typeof raw.cite === 'string' ? raw.cite : DEFAULT_QUOTE.cite;
  const align = raw.align === 'left' || raw.align === 'center' ? raw.align : DEFAULT_QUOTE.align;
  const variant = raw.variant === 'default' || raw.variant === 'emphasis' ? raw.variant : DEFAULT_QUOTE.variant;
  return { quote, cite, align, variant };
}

export const quoteBlockDefinition: BlockDefinition<'QUOTE', QuoteBlockData> = {
  type: 'QUOTE',
  label: '인용문',
  description: '인용문·출처 표시',
  icon: 'quote',
  defaultData: () => ({ ...DEFAULT_QUOTE }),
  parseData: parseQuoteData,
  summarize: (block) => {
    const q = block.data.quote.trim().replaceAll(/\s+/g, ' ');
    if (q.length === 0) {
      return '(인용문 없음)';
    }
    return q.length > 56 ? `${q.slice(0, 56)}…` : q;
  },
  validateData: (data) =>
    data.quote.trim().length === 0 ? '인용문을 입력하세요.' : null,
  loadView: async () => {
    const mod = await import('./View');
    return mod.QuoteBlockView;
  },
  loadEditor: async () => {
    const mod = await import('./Editor');
    return mod.QuoteBlockEditor;
  },
};

