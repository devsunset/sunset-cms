import { describe, expect, it } from 'vitest';

import {
  languageSwitchHref,
  localeFromPathname,
  localizedHref,
  stripLocalePrefix,
} from './locale';

describe('언어 접두사 경로', () => {
  it('URL 접두사를 판정하고 내부 경로로 되돌린다', () => {
    expect(localeFromPathname('/en/menu3.html')).toBe('en');
    expect(localeFromPathname('/menu3.html')).toBeNull();
    expect(stripLocalePrefix('/en/menu3/getting-started.html')).toBe(
      '/menu3/getting-started.html',
    );
    expect(stripLocalePrefix('/ko')).toBe('/');
  });

  it('내부 링크는 슬러그 URL을 유지하고 접두사만 떼어 낸다', () => {
    expect(localizedHref('/', 'en')).toBe('/');
    expect(localizedHref('/menu3.html', 'en')).toBe('/menu3.html');
    expect(localizedHref('/ko/search.html?q=guide', 'en')).toBe(
      '/search.html?q=guide',
    );
    expect(localizedHref('https://example.com/guide', 'en')).toBe(
      'https://example.com/guide',
    );
    expect(localizedHref('/assets/banner.svg', 'en')).toBe(
      '/assets/banner.svg',
    );
    expect(localizedHref('/sitemap.xml', 'en')).toBe('/sitemap.xml');
  });

  it('전환 시 경로·쿼리·해시를 유지한다', () => {
    expect(
      languageSwitchHref(
        '/menu3/getting-started.html',
        '?page=2',
        '#top',
        'en',
      ),
    ).toBe('/menu3/getting-started.html?page=2#top');
    expect(languageSwitchHref('/en/search.html', '?q=guide', '', 'ko')).toBe(
      '/search.html?q=guide',
    );
  });
});
