import type { BlockDefinition, HeadingBlockData } from '../../types';

const DEFAULT_HEADING: HeadingBlockData = {
  text: '새 제목',
  level: 2,
  align: 'left',
  variant: 'default',
};

function parseHeadingData(input: unknown): HeadingBlockData {
  if (input == null || typeof input !== 'object' || Array.isArray(input)) {
    return DEFAULT_HEADING;
  }
  const raw = input as Record<string, unknown>;
  /** 빈 문자열도 유지(편집 중·IME 조합). 비어 있으면 기본값으로 덮어쓰면 삭제/한글 입력 시 커서·값이 튐 */
  const text = typeof raw.text === 'string' ? raw.text : DEFAULT_HEADING.text;
  const level = raw.level === 2 || raw.level === 3 || raw.level === 4 ? raw.level : DEFAULT_HEADING.level;
  const align =
    raw.align === 'left' || raw.align === 'center' || raw.align === 'right'
      ? raw.align
      : DEFAULT_HEADING.align;
  const variant =
    raw.variant === 'default' || raw.variant === 'accent' ? raw.variant : DEFAULT_HEADING.variant;
  return { text, level, align, variant };
}

export const headingBlockDefinition: BlockDefinition<'HEADING', HeadingBlockData> = {
  type: 'HEADING',
  label: '제목',
  description: '제목·소제목 표시',
  icon: 'heading',
  defaultData: () => ({ ...DEFAULT_HEADING }),
  parseData: parseHeadingData,
  summarize: (block) => {
    const t = block.data.text.trim();
    return t.length > 0 ? t : '(제목 없음)';
  },
  validateData: (data) =>
    data.text.trim().length === 0 ? '제목 텍스트를 입력하세요.' : null,
  loadView: async () => {
    const mod = await import('./View');
    return mod.HeadingBlockView;
  },
  loadEditor: async () => {
    const mod = await import('./Editor');
    return mod.HeadingBlockEditor;
  },
};

