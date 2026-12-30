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
    const blocks = (parsed as { blocks?: unknown }).blocks;
    if (!Array.isArray(blocks)) return '';
    const chunks = new Set<string>();
    collectBlockText(blocks, chunks);
    return [...chunks].join(' ');
  } catch {
    return '';
  }
}

export function searchSummary(item: SearchItem): string {
  const contentText =
    typeof item.contentText === 'string' ? plainText(item.contentText) : '';
  if (contentText && !contentText.startsWith('{')) return contentText;
  const body = typeof item.body === 'string' ? item.body.trim() : '';
  if (!body) return '';
  if (body.startsWith('{') || body.startsWith('[')) {
    return summaryFromJsonBody(body);
  }
  return plainText(body);
}
