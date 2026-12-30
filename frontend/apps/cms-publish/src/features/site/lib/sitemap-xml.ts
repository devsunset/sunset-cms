const XML_DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>\n';

export const EMPTY_SITEMAP_URLSET = `${XML_DECLARATION}<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>\n`;
export const EMPTY_SITEMAP_INDEX = `${XML_DECLARATION}<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></sitemapindex>\n`;

/**
 * upstream 본문을 유효한 sitemap XML로 정규화한다.
 * - XML 선언이 없으면 붙인다.
 * - 사이트 URL이 설정되지 않아 상대 경로로 생성된 <loc>는 공개 origin 기준
 *   절대 URL로 바꾼다(sitemap 규격은 절대 URL만 허용한다).
 * - XML이 아닌 본문(오류 문구 등)은 빈 sitemap으로 대체한다.
 */
export function normalizeSitemapXml(body: string, origin: string, part: string | null): string {
  const trimmed = body.replace(/^\uFEFF/, '').trimStart();
  if (!trimmed.startsWith('<')) {
    return part ? EMPTY_SITEMAP_URLSET : EMPTY_SITEMAP_INDEX;
  }
  const withDeclaration = trimmed.startsWith('<?xml') ? trimmed : XML_DECLARATION + trimmed;
  return withDeclaration.replace(/<loc>([^<]*)<\/loc>/g, (match, loc: string) => {
    const value = loc.trim();
    if (/^https?:\/\//i.test(value)) {
      return match;
    }
    const path = value.startsWith('/') ? value : `/${value}`;
    return `<loc>${origin}${path}</loc>`;
  });
}
