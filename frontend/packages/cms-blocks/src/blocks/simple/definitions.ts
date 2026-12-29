/** 단순 블록(갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일·배너)의 단일 정의.
 * 데이터는 문자열 필드 맵으로 통일해 편집·파싱·미리보기·공개 렌더링이 같은 규칙을 쓴다. */
export type SimpleBlockData = Readonly<Record<string, string>>;
export type SimpleBlockField = Readonly<{
  key: string;
  label: string;
  kind: 'text' | 'textarea' | 'lines' | 'select';
  placeholder?: string;
  help?: string;
  options?: readonly Readonly<{ value: string; label: string }>[];
}>;
export type SimpleBlockDefinition = Readonly<{
  type: string;
  label: string;
  description: string;
  icon: string;
  fields: readonly SimpleBlockField[];
  defaults: SimpleBlockData;
}>;

const titleField: SimpleBlockField = { key: 'title', label: '제목', kind: 'text', placeholder: '제목을 입력하세요' };
const textField: SimpleBlockField = { key: 'text', label: '본문', kind: 'textarea', placeholder: '내용을 입력하세요' };
const hrefField: SimpleBlockField = { key: 'href', label: '링크 주소', kind: 'text', placeholder: '/menu3 또는 https://…' };
const labelField: SimpleBlockField = { key: 'label', label: '버튼 문구', kind: 'text', placeholder: '자세히 보기' };

export const SIMPLE_BLOCK_DEFINITIONS: readonly SimpleBlockDefinition[] = [
  { type: 'GALLERY', label: '갤러리', description: '이미지 여러 장을 격자로 표시', icon: 'gallery',
    fields: [titleField, { key: 'items', label: '이미지 목록', kind: 'lines', help: '한 줄에 하나씩 "이미지 주소 | 대체 텍스트" 형식으로 입력하세요.', placeholder: '/images/a.jpg | 설명' }],
    defaults: { title: '', items: '' } },
  { type: 'VIDEO', label: '동영상', description: 'YouTube·Vimeo·MP4 동영상 삽입', icon: 'video',
    fields: [titleField, { key: 'url', label: '동영상 주소', kind: 'text', placeholder: 'https://www.youtube.com/watch?v=…' }, { key: 'caption', label: '설명(선택)', kind: 'text' }],
    defaults: { title: '', url: '', caption: '' } },
  { type: 'TABLE', label: '표', description: '행·열 데이터 표', icon: 'table',
    fields: [titleField, { key: 'rows', label: '표 내용', kind: 'lines', help: '한 줄이 한 행입니다. 셀은 | 로 구분하고 첫 줄이 머리글입니다.', placeholder: '구분 | 내용' }],
    defaults: { title: '', rows: '구분 | 내용\n예시 | 값을 입력하세요' } },
  { type: 'LIST', label: '목록', description: '순서·글머리 목록', icon: 'list',
    fields: [{ key: 'style', label: '목록 종류', kind: 'select', options: [{ value: 'bullet', label: '글머리 목록' }, { value: 'number', label: '번호 목록' }, { value: 'check', label: '체크 목록' }] },
      { key: 'items', label: '항목', kind: 'lines', help: '한 줄에 항목 하나씩 입력하세요.' }],
    defaults: { style: 'bullet', items: '첫 번째 항목\n두 번째 항목' } },
  { type: 'CTA', label: '버튼/CTA', description: '행동 유도 문구와 버튼', icon: 'cta',
    fields: [titleField, textField, labelField, hrefField],
    defaults: { title: '지금 시작하세요', text: '', label: '자세히 보기', href: '/' } },
  { type: 'CARD', label: '카드', description: '제목·본문·링크 카드', icon: 'card',
    fields: [titleField, textField, labelField, hrefField],
    defaults: { title: '카드 제목', text: '카드 내용을 입력하세요.', label: '', href: '' } },
  { type: 'ACCORDION', label: '아코디언(FAQ)', description: '펼쳐 보는 질문·답변', icon: 'accordion',
    fields: [{ key: 'items', label: '질문·답변', kind: 'lines', help: '한 줄에 하나씩 "질문 | 답변" 형식으로 입력하세요.' }],
    defaults: { items: '자주 묻는 질문 | 답변을 입력하세요.' } },
  { type: 'TABS', label: '탭', description: '탭으로 나눈 내용', icon: 'tabs',
    fields: [{ key: 'items', label: '탭 내용', kind: 'lines', help: '한 줄에 하나씩 "탭 이름 | 내용" 형식으로 입력하세요.' }],
    defaults: { items: '개요 | 개요 내용을 입력하세요.\n상세 | 상세 내용을 입력하세요.' } },
  { type: 'DIVIDER', label: '구분선', description: '내용 구분선', icon: 'divider',
    fields: [{ key: 'label', label: '가운데 문구(선택)', kind: 'text' }],
    defaults: { label: '' } },
  { type: 'CODE', label: '코드', description: '코드 블록', icon: 'code',
    fields: [{ key: 'language', label: '언어', kind: 'text', placeholder: 'bash' }, { key: 'code', label: '코드', kind: 'textarea', placeholder: '코드를 입력하세요' }],
    defaults: { language: '', code: '' } },
  { type: 'FILE_DOWNLOAD', label: '파일 다운로드', description: '첨부 파일 다운로드 링크', icon: 'file',
    fields: [{ key: 'label', label: '파일 이름', kind: 'text', placeholder: '안내문.pdf' }, hrefField, { key: 'description', label: '설명(선택)', kind: 'text' }],
    defaults: { label: '파일 다운로드', href: '', description: '' } },
  { type: 'BANNER', label: '배너', description: '공지·안내 배너', icon: 'banner',
    fields: [titleField, textField, labelField, hrefField,
      { key: 'tone', label: '배너 종류', kind: 'select', options: [{ value: 'info', label: '안내' }, { value: 'notice', label: '공지' }, { value: 'warning', label: '주의' }] }],
    defaults: { title: '안내', text: '', label: '', href: '', tone: 'info' } },
];

export function getSimpleBlockDefinition(type: string): SimpleBlockDefinition {
  const def = SIMPLE_BLOCK_DEFINITIONS.find((d) => d.type === type);
  if (def == null) throw new Error(`Unknown simple block type: ${type}`);
  return def;
}

export function parseSimpleBlockData(type: string, input: unknown): SimpleBlockData {
  const def = getSimpleBlockDefinition(type);
  const raw = input != null && typeof input === 'object' && !Array.isArray(input)
    ? (input as Record<string, unknown>) : {};
  const out: Record<string, string> = {};
  for (const field of def.fields) {
    out[field.key] = typeof raw[field.key] === 'string' ? (raw[field.key] as string) : (def.defaults[field.key] ?? '');
  }
  return out;
}

export function splitLines(value: string): string[] {
  return value.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);
}

export function splitPair(line: string): readonly [string, string] {
  const idx = line.indexOf('|');
  if (idx < 0) return [line.trim(), ''];
  return [line.slice(0, idx).trim(), line.slice(idx + 1).trim()];
}

/** 외부 링크는 새 창, 내부 경로는 같은 창. javascript: 등 위험 스킴은 차단한다. */
export function safeHref(href: string): string | null {
  const v = href.trim();
  if (v.length === 0) return null;
  if (v.startsWith('/') || v.startsWith('#')) return v;
  if (/^https?:\/\//i.test(v) || /^mailto:/i.test(v) || /^tel:/i.test(v)) return v;
  return null;
}
