import type { SearchItem } from '../types/search';

const NON_TEXT_KEYS = new Set([
  'id',
  'type',
  'href',
  'url',
  'src',
  'websrc',
  'mobilesrc',
  'label',
  'align',
  'variant',
  'tone',
  'ratio',
  'gap',
  'level',
  'style',
]);

function plainText(text: string): string {
  return text
    .replaceAll(/<[^>]*>/g, ' ')
    .replaceAll(/\/assets\/\S+/g, ' ')
    .replaceAll(/https?:\/\/\S+/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim();
}

function collectBlockText(value: unknown, chunks: Set<string>): void {
  if (typeof value === 'string') {
    const text = plainText(value);
    if (text) chunks.add(text);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((nested) => collectBlockText(nested, chunks));
    return;
  }
  if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, nested]) => {
      if (!NON_TEXT_KEYS.has(key.toLowerCase())) {
        collectBlockText(nested, chunks);
      }
    });
  }
}

/** 레거시 색인의 JSON body에서도 본문 블록 텍스트만 뽑아 요약으로 쓴다. */
function summaryFromJsonBody(body: string): string {
  try {
    const parsed: unknown = JSON.parse(body);
    if (!parsed || typeof parsed !== 'object') return '';
    const blocks = Array.isArray(parsed)
      ? parsed
      : (parsed as { blocks?: unknown }).blocks;
    if (!Array.isArray(blocks)) return '';
    const chunks = new Set<string>();
    collectBlockText(blocks, chunks);
    return [...chunks].join(' ');
  } catch {
    return '';
  }
}

function summaryFromField(value: unknown): string {
  if (typeof value !== 'string') return '';
  const text = value.trim();
  if (!text) return '';
  // 레거시 색인의 JSON(객체·배열)은 원문을 노출하지 않고 블록 본문만 뽑는다.
  if (text.startsWith('{') || text.startsWith('[')) {
    return summaryFromJsonBody(text);
  }
  return plainText(text);
}

export function searchSummary(item: SearchItem): string {
  return summaryFromField(item.contentText) || summaryFromField(item.body);
}
