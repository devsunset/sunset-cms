import { describe, expect, it } from 'vitest';

import { normalizeSitemapXml } from './sitemap-xml';

const INDEX_XML =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  '  <sitemap>\n' +
  '    <loc>sitemap.xml?part=1</loc>\n' +
  '    <lastmod>2026-12-30T07:09:05Z</lastmod>\n' +
  '  </sitemap>\n' +
  '</sitemapindex>\n';

describe('normalizeSitemapXml', () => {
  it('상대 경로 loc를 절대 URL로 바꾸고 XML 선언을 유지한다', () => {
    const xml = normalizeSitemapXml(INDEX_XML, 'http://localhost:3000', null);
    expect(xml.startsWith('<?xml')).toBe(true);
    expect(xml).toContain('<loc>http://localhost:3000/sitemap.xml?part=1</loc>');
  });

  it('XML 선언이 없으면 붙이고 절대 URL은 그대로 둔다', () => {
    const xml = normalizeSitemapXml(
      '<urlset><url><loc>/a.html</loc></url><url><loc>https://example.com/b.html</loc></url></urlset>',
      'https://example.com',
      '1',
    );
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<loc>https://example.com/a.html</loc>');
    expect(xml).toContain('<loc>https://example.com/b.html</loc>');
  });

  it('XML이 아닌 본문은 빈 sitemap으로 대체한다', () => {
    expect(normalizeSitemapXml('error', 'http://localhost:3000', null)).toContain('<sitemapindex');
    expect(normalizeSitemapXml('error', 'http://localhost:3000', '1')).toContain('<urlset');
  });
});
