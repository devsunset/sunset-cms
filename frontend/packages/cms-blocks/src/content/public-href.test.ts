import { describe, expect, it } from 'vitest';

import { withPublicHrefSuffix } from './public-href';

describe('withPublicHrefSuffix', () => {
  it('내부 페이지 링크에 .html을 붙인다', () => {
    expect(withPublicHrefSuffix('/menu3/start')).toBe('/menu3/start.html');
    expect(withPublicHrefSuffix('/menu3')).toBe('/menu3.html');
    expect(withPublicHrefSuffix('/search?q=guide')).toBe('/search.html?q=guide');
    expect(withPublicHrefSuffix('/menu3#top')).toBe('/menu3.html#top');
  });

  it('이미 접미사가 있거나 페이지가 아닌 링크는 그대로 둔다', () => {
    expect(withPublicHrefSuffix('/menu3.html')).toBe('/menu3.html');
    expect(withPublicHrefSuffix('/')).toBe('/');
    expect(withPublicHrefSuffix('#section')).toBe('#section');
    expect(withPublicHrefSuffix('https://example.com/menu3')).toBe(
      'https://example.com/menu3',
    );
    expect(withPublicHrefSuffix('/assets/abc/guide.pdf')).toBe(
      '/assets/abc/guide.pdf',
    );
    expect(withPublicHrefSuffix('/files/guide.pdf')).toBe('/files/guide.pdf');
    expect(withPublicHrefSuffix('/sitemap.xml')).toBe('/sitemap.xml');
    expect(withPublicHrefSuffix('/api/asset/abc/x.png')).toBe(
      '/api/asset/abc/x.png',
    );
  });
});
