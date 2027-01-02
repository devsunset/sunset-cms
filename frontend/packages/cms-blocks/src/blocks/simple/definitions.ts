/** 단순 블록(갤러리·동영상·표·목록·CTA·카드·아코디언·탭·구분선·코드·파일·배너·빠른 메뉴·지표 카드·공지 목록·타이틀 배너)의 단일 정의.
 * 데이터는 문자열 필드 맵으로 통일해 편집·파싱·미리보기·공개 렌더링이 같은 규칙을 쓴다. */
import { withPublicHrefSuffix } from '../../content/public-href';

export type SimpleBlockData = Readonly<Record<string, string>>;
export type SimpleBlockField = Readonly<{
  key: string;
  label: string;
  kind: 'text' | 'textarea' | 'lines' | 'select';
  placeholder?: string;
  help?: string;
  options?: readonly Readonly<{ value: string; label: string }>[];
  /** DAM 자산 선택 버튼. append-line은 "주소 | 대체 텍스트" 줄을 추가하고, replace는 값을 교체한다. */
  assetPick?: Readonly<{
    kind: 'image' | 'video' | 'file';
    mode: 'append-line' | 'replace';
    /** 비어 있거나 기본값일 때 자산 이름으로 함께 채울 필드 키(파일 다운로드 이름 등) */
    fillLabelKey?: string;
  }>;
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
    fields: [titleField, { key: 'items', label: '이미지 목록', kind: 'lines', help: '한 줄에 하나씩 "이미지 주소 | 대체 텍스트" 형식으로 입력하세요. 자산에서 선택하면 한 줄이 추가됩니다.', placeholder: '/images/a.jpg | 설명', assetPick: { kind: 'image', mode: 'append-line' } }],
    defaults: { title: '', items: '' } },
  { type: 'VIDEO', label: '동영상', description: 'YouTube·Vimeo·MP4 동영상 삽입', icon: 'video',
    fields: [titleField, { key: 'url', label: '동영상 주소', kind: 'text', placeholder: 'https://www.youtube.com/watch?v=…', help: 'YouTube·Vimeo 주소를 직접 입력하거나, 자산 관리에 등록된 동영상 파일을 선택하세요.', assetPick: { kind: 'video', mode: 'replace' } }, { key: 'caption', label: '설명(선택)', kind: 'text' }],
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
    fields: [{ key: 'label', label: '파일 이름', kind: 'text', placeholder: '안내문.pdf' }, { key: 'href', label: '파일 주소', kind: 'text', placeholder: '/files/guide.pdf 또는 https://…', help: '주소를 직접 입력하거나, 자산 관리에 등록된 파일을 선택하세요.', assetPick: { kind: 'file', mode: 'replace', fillLabelKey: 'label' } }, { key: 'description', label: '설명(선택)', kind: 'text' }],
    defaults: { label: '파일 다운로드', href: '', description: '' } },
  { type: 'BANNER', label: '배너', description: '공지·안내 배너', icon: 'banner',
    fields: [titleField, textField, labelField, hrefField,
      { key: 'tone', label: '배너 종류', kind: 'select', options: [{ value: 'info', label: '안내' }, { value: 'notice', label: '공지' }, { value: 'warning', label: '주의' }] }],
    defaults: { title: '안내', text: '', label: '', href: '', tone: 'info' } },
  { type: 'QUICK_LINKS', label: '빠른 메뉴', description: '자주 찾는 메뉴 타일 격자', icon: 'quickLinks',
    fields: [titleField, { key: 'items', label: '메뉴 항목', kind: 'lines', help: '한 줄에 하나씩 "이름 | 설명 | 링크" 형식으로 입력하세요. 설명과 링크는 비워 둘 수 있고, 링크가 없으면 이동하지 않는 타일로 표시됩니다.', placeholder: '계좌 조회 | 잔액과 거래 내역 확인 | /accounts' }],
    defaults: { title: '', items: '계좌 조회 | 잔액과 거래 내역 확인 |\n이체 | 다른 계좌로 송금 |\n카드 관리 | 이용 내역과 한도 확인 |\n고객센터 | 자주 묻는 질문과 상담 |' } },
  { type: 'STATS', label: '지표 카드', description: '큰 숫자로 보여 주는 지표 격자', icon: 'stats',
    fields: [titleField, { key: 'items', label: '지표 항목', kind: 'lines', help: '한 줄에 하나씩 "이름 | 값 | 보조 설명" 형식으로 입력하세요. 보조 설명은 비워 둘 수 있습니다.', placeholder: '총자산 | 1,240억 원 | 전년 대비 +8.2%' }],
    defaults: { title: '', items: '총자산 | 1,240억 원 | 전년 대비 +8.2%\n고객 수 | 320만 명 |\n지점·ATM | 480곳 | 전국 주요 도시' } },
  { type: 'NOTICE_LIST', label: '공지 목록', description: '제목·날짜 공지 목록', icon: 'noticeList',
    fields: [titleField, { key: 'items', label: '공지 항목', kind: 'lines', help: '한 줄에 하나씩 "제목 | 날짜 | 링크" 형식으로 입력하세요. 날짜는 2026-12-30 형식이며, 링크는 비워 둘 수 있습니다.', placeholder: '시스템 점검 안내 | 2026-12-30 | /notice/1' }],
    defaults: { title: '공지사항', items: '시스템 점검 안내 | 2026-12-30 |\n서비스 이용 약관 개정 안내 | 2026-12-20 |' } },
  { type: 'TITLE_BANNER', label: '타이틀 배너', description: '큰 배너 모양 제목 영역', icon: 'titleBanner',
    fields: [
      { key: 'eyebrow', label: '상단 라벨(선택)', kind: 'text', placeholder: '예: 예금 · 적금' },
      { key: 'title', label: '큰 제목', kind: 'text', placeholder: '배너에 크게 보여 줄 제목을 입력하세요' },
      { key: 'subtitle', label: '부제목(선택)', kind: 'textarea', placeholder: '제목 아래에 보여 줄 설명을 입력하세요' },
      { key: 'image', label: '배경 이미지(선택)', kind: 'text', placeholder: '/images/banner.jpg', help: '주소를 직접 입력하거나, 자산 관리에 등록된 이미지를 선택하세요. 비우면 테마 색상 배너로 표시됩니다.', assetPick: { kind: 'image', mode: 'replace' } },
      { key: 'align', label: '정렬', kind: 'select', options: [{ value: 'left', label: '왼쪽 정렬' }, { value: 'center', label: '가운데 정렬' }] },
      labelField, hrefField,
    ],
    defaults: { eyebrow: '', title: '타이틀 배너 제목', subtitle: '', image: '', align: 'left', label: '', href: '' } },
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
    const value = typeof raw[field.key] === 'string' ? (raw[field.key] as string) : (def.defaults[field.key] ?? '');
    // 선택 필드는 허용된 값만 유지한다(편집기 셀렉트 빈 표시·공개 뷰 폴백 방지).
    out[field.key] =
      field.kind === 'select' && !(field.options ?? []).some((opt) => opt.value === value)
        ? (def.defaults[field.key] ?? field.options?.[0]?.value ?? '')
        : value;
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

/** "첫째 | 둘째 | 셋째" 줄을 세 부분으로 나눈다. 셋째 안의 | 는 그대로 둔다. */
export function splitTriple(line: string): readonly [string, string, string] {
  const parts = line.split('|');
  return [
    (parts[0] ?? '').trim(),
    (parts[1] ?? '').trim(),
    parts.slice(2).join('|').trim(),
  ];
}

/** 공지 날짜(2026-12-30·2026.12.30·2026/12/30)를 ISO 날짜로 정규화한다. 실제 날짜가 아니면 null. */
export function noticeDateIso(value: string): string | null {
  const match = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/.exec(value.trim());
  if (match == null) return null;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (
    date.getUTCFullYear() !== Number(year) ||
    date.getUTCMonth() !== Number(month) - 1 ||
    date.getUTCDate() !== Number(day)
  ) {
    return null;
  }
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}

/** 외부 링크는 새 창, 내부 경로는 같은 창. javascript: 등 위험 스킴은 차단한다. */
export function safeHref(href: string): string | null {
  const v = href.trim().replace(/[\u0000-\u0020]/g, '');
  if (v.length === 0) return null;
  // 프로토콜 상대 주소(//evil.example, /\evil.example, 탭·개행 낀 형태)는 내부 경로 위장이라 차단한다.
  if (v.includes('\\') || v.startsWith('//')) return null;
  if (v.startsWith('#')) return v;
  // 내부 페이지 링크는 공개 URL 규칙(.html 접미사)에 맞춰 렌더링한다.
  if (v.startsWith('/')) return withPublicHrefSuffix(v);
  if (/^https?:\/\//i.test(v) || /^mailto:/i.test(v) || /^tel:/i.test(v)) return v;
  return null;
}

/** 이미지·동영상 파일 주소: 내부 경로 또는 http(s)만 허용한다(mailto·data·javascript 등 차단). */
export function safeMediaUrl(url: string): string | null {
  const v = url.trim().replace(/[\u0000-\u0020]/g, '');
  if (v.length === 0) return null;
  if (v.includes('\\') || v.startsWith('//')) return null;
  if (v.startsWith('/')) return v;
  if (/^https?:\/\//i.test(v)) return v;
  return null;
}

/** YouTube·Vimeo 주소만 임베드 주소로 바꾼다. 호스트를 확인해 경로에 낀 문자열로는 속지 않는다. */
export function videoEmbedUrl(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (host === 'youtu.be') {
    const id = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
    return /^[\w-]{6,}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    const fromQuery = parsed.searchParams.get('v') ?? '';
    const segments = parsed.pathname.split('/').filter(Boolean);
    const id =
      fromQuery ||
      (segments[0] === 'shorts' || segments[0] === 'embed' || segments[0] === 'live'
        ? (segments[1] ?? '')
        : '');
    return /^[\w-]{6,}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = parsed.pathname.split('/').filter(Boolean).find((s) => /^\d+$/.test(s)) ?? '';
    return id.length > 0 ? `https://player.vimeo.com/video/${id}` : null;
  }
  return null;
}

function linkPairError(data: SimpleBlockData, required: boolean): string | null {
  const label = (data.label ?? '').trim();
  const href = (data.href ?? '').trim();
  if (label.length === 0 && href.length === 0) {
    return required ? '버튼 문구와 링크 주소를 입력하세요.' : null;
  }
  if (label.length === 0) return '버튼 문구를 입력하세요.';
  if (href.length === 0) return '링크 주소를 입력하세요.';
  if (safeHref(href) == null) return '링크 주소는 / 로 시작하는 내부 경로 또는 https:// 주소여야 합니다.';
  return null;
}

/**
 * 편집 모달 확인 가능 여부. 공개 화면에서 보이지 않거나 링크가 사라지는
 * 반쪽 상태로는 저장할 수 없게 한다(오류 문구는 모달 하단에 표시).
 */
export function validateSimpleBlockData(type: string, input: unknown): string | null {
  const data = parseSimpleBlockData(type, input);
  switch (type) {
    case 'GALLERY': {
      const items = splitLines(data.items ?? '').map(splitPair);
      if (items.length === 0) return '이미지 목록에 이미지 주소를 한 줄에 하나씩 입력하세요.';
      if (items.some(([src]) => safeMediaUrl(src) == null)) {
        return '이미지 주소는 / 로 시작하는 내부 경로 또는 https:// 주소여야 합니다.';
      }
      return null;
    }
    case 'VIDEO': {
      const url = (data.url ?? '').trim();
      if (url.length === 0) return '동영상 주소를 입력하세요.';
      if (videoEmbedUrl(url) == null && safeMediaUrl(url) == null) {
        return 'YouTube·Vimeo 주소 또는 https:// 동영상 파일 주소를 입력하세요.';
      }
      return null;
    }
    case 'TABLE': {
      const rows = splitLines(data.rows ?? '');
      if (rows.length === 0) return '표 내용을 한 줄 이상 입력하세요.';
      return null;
    }
    case 'LIST':
      return splitLines(data.items ?? '').length === 0 ? '목록 항목을 한 줄 이상 입력하세요.' : null;
    case 'CTA': {
      if ((data.title ?? '').trim().length === 0 && (data.text ?? '').trim().length === 0) {
        return '제목이나 본문을 입력하세요.';
      }
      return linkPairError(data, true);
    }
    case 'CARD':
    case 'BANNER': {
      if ((data.title ?? '').trim().length === 0 && (data.text ?? '').trim().length === 0) {
        return '제목이나 본문을 입력하세요.';
      }
      return linkPairError(data, false);
    }
    case 'ACCORDION': {
      const items = splitLines(data.items ?? '').map(splitPair);
      if (items.length === 0) return '질문·답변을 "질문 | 답변" 형식으로 한 줄 이상 입력하세요.';
      if (items.some(([q, a]) => q.length === 0 || a.length === 0)) {
        return '각 줄은 "질문 | 답변" 형식으로 질문과 답변을 모두 입력하세요.';
      }
      return null;
    }
    case 'TABS': {
      const items = splitLines(data.items ?? '').map(splitPair);
      if (items.length === 0) return '탭 내용을 "탭 이름 | 내용" 형식으로 한 줄 이상 입력하세요.';
      if (items.some(([t, body]) => t.length === 0 || body.length === 0)) {
        return '각 줄은 "탭 이름 | 내용" 형식으로 이름과 내용을 모두 입력하세요.';
      }
      return null;
    }
    case 'CODE':
      return (data.code ?? '').trim().length === 0 ? '코드를 입력하세요.' : null;
    case 'FILE_DOWNLOAD': {
      if ((data.label ?? '').trim().length === 0) return '파일 이름을 입력하세요.';
      const href = (data.href ?? '').trim();
      if (href.length === 0) return '파일 링크 주소를 입력하세요.';
      if (safeHref(href) == null) return '파일 링크 주소는 / 로 시작하는 내부 경로 또는 https:// 주소여야 합니다.';
      return null;
    }
    case 'QUICK_LINKS': {
      const items = splitLines(data.items ?? '').map(splitTriple);
      if (items.length === 0) {
        return '메뉴 항목을 "이름 | 설명 | 링크" 형식으로 한 줄 이상 입력하세요.';
      }
      if (items.some(([name]) => name.length === 0)) {
        return '각 줄은 "이름 | 설명 | 링크" 형식으로 이름을 입력하세요.';
      }
      if (items.some(([, , href]) => href.length > 0 && safeHref(href) == null)) {
        return '링크 주소는 / 로 시작하는 내부 경로 또는 https:// 주소여야 합니다.';
      }
      return null;
    }
    case 'STATS': {
      const items = splitLines(data.items ?? '').map(splitTriple);
      if (items.length === 0) {
        return '지표 항목을 "이름 | 값 | 보조 설명" 형식으로 한 줄 이상 입력하세요.';
      }
      if (items.some(([name, value]) => name.length === 0 || value.length === 0)) {
        return '각 줄은 "이름 | 값 | 보조 설명" 형식으로 이름과 값을 모두 입력하세요.';
      }
      return null;
    }
    case 'NOTICE_LIST': {
      const items = splitLines(data.items ?? '').map(splitTriple);
      if (items.length === 0) {
        return '공지 항목을 "제목 | 날짜 | 링크" 형식으로 한 줄 이상 입력하세요.';
      }
      if (items.some(([title]) => title.length === 0)) {
        return '각 줄은 "제목 | 날짜 | 링크" 형식으로 제목을 입력하세요.';
      }
      if (items.some(([, date]) => noticeDateIso(date) == null)) {
        return '날짜는 2026-12-30 형식으로 입력하세요.';
      }
      if (items.some(([, , href]) => href.length > 0 && safeHref(href) == null)) {
        return '링크 주소는 / 로 시작하는 내부 경로 또는 https:// 주소여야 합니다.';
      }
      return null;
    }
    case 'TITLE_BANNER': {
      if ((data.title ?? '').trim().length === 0) {
        return '타이틀 배너의 큰 제목을 입력하세요.';
      }
      const image = (data.image ?? '').trim();
      if (image.length > 0 && safeMediaUrl(image) == null) {
        return '배경 이미지 주소는 / 로 시작하는 내부 경로 또는 https:// 주소여야 합니다.';
      }
      return linkPairError(data, false);
    }
    case 'DIVIDER':
      return null;
    default:
      return null;
  }
}
