/**
 * 목록 카드용 요약·날짜 표시.
 * URL 경로·초 단위 ISO 날짜를 그대로 노출하지 않기 위해 한곳에서 변환한다.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

function trimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function stripHtml(text: string): string {
  return text
    .replaceAll(/<[^>]*>/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim();
}

function summaryFromBlocks(metadata: Record<string, unknown>): string {
  const blocks = metadata.blocks;
  if (!Array.isArray(blocks)) return '';
  for (const block of blocks) {
    if (!isRecord(block) || !isRecord(block.data)) continue;
    const text =
      trimmedString(block.data.text) ||
      trimmedString(block.data.html) ||
      trimmedString(block.data.caption);
    const plain = stripHtml(text);
    if (plain.length > 0) return plain;
  }
  return '';
}

/**
 * SEO 설명 → GEO AI 요약 → 본문 첫 블록 텍스트 순으로 요약을 고른다.
 * 없으면 빈 문자열(카드에서 요약 영역을 숨긴다).
 */
export function contentSummary(
  metadata: Record<string, unknown> | null | undefined,
  maxLength = 120,
): string {
  if (!isRecord(metadata)) return '';
  const page = isRecord(metadata.page) ? metadata.page : undefined;
  const seo = page && isRecord(page.seo) ? page.seo : undefined;
  const geo = page && isRecord(page.geo) ? page.geo : undefined;
  const candidates = [
    trimmedString(seo?.description),
    trimmedString(seo?.ogDescription),
    trimmedString(geo?.aiSummary),
    summaryFromBlocks(metadata),
  ];
  const picked = candidates.find((c) => c.length > 0) ?? '';
  const plain = stripHtml(picked);
  return plain.length > maxLength
    ? `${plain.slice(0, maxLength).trimEnd()}…`
    : plain;
}

/** 공개 화면 날짜: `YYYY.MM.DD` (초·ISO 원문 노출 금지). 파싱 실패 시 빈 문자열. */
export function formatPublicDate(input: string | null | undefined): string {
  if (!input || input.trim() === '') return '';
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}

/** metadata.page.meta.category — 카드 카테고리 칩. 없으면 빈 문자열. */
export function contentCategory(
  metadata: Record<string, unknown> | null | undefined,
): string {
  if (!isRecord(metadata)) return '';
  const page = isRecord(metadata.page) ? metadata.page : undefined;
  const meta = page && isRecord(page.meta) ? page.meta : undefined;
  return trimmedString(meta?.category);
}

/**
 * metadata.page.seo.ogImage(없으면 og 소셜 이미지) — 목록 썸네일용.
 * http(s) 절대 주소와 루트 상대 경로만 허용하고, 없으면 빈 문자열.
 */
export function contentOgImage(
  metadata: Record<string, unknown> | null | undefined,
): string {
  if (!isRecord(metadata)) return '';
  const page = isRecord(metadata.page) ? metadata.page : undefined;
  const seo = page && isRecord(page.seo) ? page.seo : undefined;
  const social = page && isRecord(page.social) ? page.social : undefined;
  const og =
    social && isRecord(social.openGraph) ? social.openGraph : undefined;
  const candidate =
    trimmedString(og?.['og:image']) || trimmedString(seo?.ogImage);
  return /^(https?:\/\/|\/)/.test(candidate) ? candidate : '';
}

/**
 * metadata.page.meta.language — 콘텐츠 언어 코드(ko/en 등 기본 언어만).
 * 없거나 형식이 틀리면 빈 문자열(기본 언어로 간주).
 */
export function contentLanguage(
  metadata: Record<string, unknown> | null | undefined,
): string {
  if (!isRecord(metadata)) return '';
  const page = isRecord(metadata.page) ? metadata.page : undefined;
  const meta = page && isRecord(page.meta) ? page.meta : undefined;
  const primary = trimmedString(meta?.language).toLowerCase().split('-')[0];
  return /^[a-z]{2}$/.test(primary) ? primary : '';
}

export type ContentAlternate = Readonly<{ hreflang: string; href: string }>;

/**
 * metadata.page.i18n.alternate — 언어본 연결 목록(hreflang·href).
 * 내부 경로(/...)와 http(s) 주소만 허용한다.
 */
export function contentAlternates(
  metadata: Record<string, unknown> | null | undefined,
): ContentAlternate[] {
  if (!isRecord(metadata)) return [];
  const page = isRecord(metadata.page) ? metadata.page : undefined;
  const i18n = page && isRecord(page.i18n) ? page.i18n : undefined;
  const raw = i18n?.alternate;
  if (!Array.isArray(raw)) return [];
  const alternates: ContentAlternate[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const hreflang = trimmedString(item.hreflang).toLowerCase();
    const href = trimmedString(item.href);
    const safeHref =
      href.startsWith('/') || href.startsWith('https://') || href.startsWith('http://');
    const [primary, region, ...rest] = hreflang.split('-');
    const validHreflang =
      /^[a-z]{2}$/.test(primary ?? '') &&
      (region === undefined || /^[a-z]{2}$/.test(region)) &&
      rest.length === 0;
    if (validHreflang && safeHref) {
      alternates.push({ hreflang, href });
    }
  }
  return alternates;
}
