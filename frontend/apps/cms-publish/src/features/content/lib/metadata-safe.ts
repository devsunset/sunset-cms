/**
 * Publish: `metadata` JSON 방어적 읽기 — 키 누락·타입 불일치·추가 필드에도 런타임 예외 없이 동작.
 */

export function isRecord(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

export function safeTrimString(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

export function safeString(v: unknown): string {
  if (typeof v === 'string') {
    return v;
  }
  if (typeof v === 'number' && Number.isFinite(v)) {
    return String(v);
  }
  return '';
}

export function safeFiniteNumber(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v)) {
    return v;
  }
  if (typeof v === 'string' && v.trim().length > 0) {
    const n = Number(v);
    if (Number.isFinite(n)) {
      return n;
    }
  }
  return undefined;
}

export function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string');
}

/** `metadata` 루트에서 `page` 객체 */
export function readPageBranch(metadata: unknown): Record<string, unknown> | undefined {
  if (!isRecord(metadata)) {
    return undefined;
  }
  const page = metadata.page;
  return isRecord(page) ? page : undefined;
}

export function readSeoFromPage(page: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!page) {
    return undefined;
  }
  const seo = page.seo;
  return isRecord(seo) ? seo : undefined;
}

export function readSocialFromPage(page: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!page) {
    return undefined;
  }
  const social = page.social;
  return isRecord(social) ? social : undefined;
}

export function readOpenGraphFromSocial(
  social: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!social) {
    return undefined;
  }
  const og = social.openGraph;
  return isRecord(og) ? og : undefined;
}

export function readTwitterFromSocial(
  social: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!social) {
    return undefined;
  }
  const tw = social.twitter;
  return isRecord(tw) ? tw : undefined;
}

export function readI18nFromPage(page: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!page) {
    return undefined;
  }
  const i18n = page.i18n;
  return isRecord(i18n) ? i18n : undefined;
}

/** hreflang → absolute URL 맵 (Next `alternates.languages`) */
export function parseAlternateLanguages(i18n: Record<string, unknown> | undefined): Record<string, string> | undefined {
  if (!i18n) {
    return undefined;
  }
  const raw = i18n.alternate;
  if (!Array.isArray(raw)) {
    return undefined;
  }
  const pairs: [string, string][] = [];
  for (const item of raw) {
    if (!isRecord(item)) {
      continue;
    }
    const lang = safeTrimString(item.hreflang);
    const href = safeTrimString(item.href);
    if (lang.length > 0 && href.length > 0) {
      pairs.push([lang, href]);
    }
  }
  return pairs.length > 0 ? Object.fromEntries(pairs) : undefined;
}

export function readStructuredDataFromPage(
  page: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!page) {
    return undefined;
  }
  const sd = page.structuredData;
  return isRecord(sd) ? sd : undefined;
}

/** `@graph`가 비어 있지 않은 저장 JSON-LD인지 */
export function hasNonEmptyJsonLdGraph(structuredData: Record<string, unknown> | undefined): boolean {
  if (!structuredData) {
    return false;
  }
  const g = structuredData['@graph'];
  if (!Array.isArray(g)) {
    return false;
  }
  return g.length > 0;
}

/** `@graph` 배열 또는 단일 노드(`@context` + `@type`) 등 렌더 가능한 저장 JSON-LD */
export function hasRenderableStructuredData(structuredData: Record<string, unknown> | undefined): boolean {
  if (!structuredData) {
    return false;
  }
  if (hasNonEmptyJsonLdGraph(structuredData)) {
    return true;
  }
  return structuredData['@context'] != null && structuredData['@type'] != null;
}

/**
 * `<script type="application/ld+json">`용 — 순환 참조 시 `{}`, `</script>` 깨짐 방지.
 */
/** JSON-LD를 `<script>`에 넣을 때 `</` 시퀀스 깨짐 방지용 이스케이프 접두(백슬래시 + u003c). */
const JSON_LD_LT_ESCAPE = `${String.fromCodePoint(0x5c)}u003c`;

export function safeJsonLdSerialize(value: unknown): string {
  try {
    const s = JSON.stringify(value);
    return s.replaceAll('<', JSON_LD_LT_ESCAPE);
  } catch {
    return '{}';
  }
}
