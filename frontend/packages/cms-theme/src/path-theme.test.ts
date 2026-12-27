import { describe, expect, it } from 'vitest';

import {
  normalizePathnameForTheme,
  parseCommaSeparatedPrefixes,
  resolveThemeIdFromPath,
  stripLongestMatchingPrefixOnce,
} from './path-theme';

describe('normalizePathnameForTheme', () => {
  it('.html 접미사를 제거한다', () => {
    expect(normalizePathnameForTheme('/menu1/guide.html', '.html')).toBe('/menu1/guide');
  });

  it('접미사만 있는 경로는 루트로 만든다', () => {
    expect(normalizePathnameForTheme('/.html', '.html')).toBe('/');
  });

  it('빈 경로는 루트로 만든다', () => {
    expect(normalizePathnameForTheme('', '.html')).toBe('/');
  });
});

describe('stripLongestMatchingPrefixOnce', () => {
  it('가장 긴 prefix를 우선 제거한다', () => {
    expect(
      stripLongestMatchingPrefixOnce('/admin/content/contents/preview/live/menu1', [
        '/admin/content/contents/preview',
        '/admin/content/contents/preview/live',
      ]),
    ).toBe('/menu1');
  });

  it('prefix와 정확히 같으면 루트를 반환한다', () => {
    expect(stripLongestMatchingPrefixOnce('/admin/preview', ['/admin/preview'])).toBe('/');
  });

  it('부분 문자열만 겹치는 prefix는 제거하지 않는다', () => {
    expect(stripLongestMatchingPrefixOnce('/administrator/menu1', ['/admin'])).toBe('/administrator/menu1');
  });
});

describe('resolveThemeIdFromPath', () => {
  it('메뉴 prefix로 테마를 해석한다', () => {
    expect(resolveThemeIdFromPath({ pathname: '/menu3/contents/1' })).toBe('menu3');
    expect(resolveThemeIdFromPath({ pathname: '/menu3' })).toBe('menu3');
  });

  it('.html 접미사와 미리보기 prefix를 함께 처리한다', () => {
    expect(
      resolveThemeIdFromPath({
        pathname: '/admin/content/contents/preview/menu2/guide.html',
        htmlSuffix: '.html',
        stripPathPrefixes: ['/admin/content/contents/preview'],
      }),
    ).toBe('menu2');
  });

  it('규칙에 없는 경로와 내부 경로는 undefined를 반환한다', () => {
    expect(resolveThemeIdFromPath({ pathname: '/unknown/page' })).toBeUndefined();
    expect(resolveThemeIdFromPath({ pathname: '/api/contents' })).toBeUndefined();
    expect(resolveThemeIdFromPath({ pathname: '/_next/static/chunk.js' })).toBeUndefined();
  });
});

describe('parseCommaSeparatedPrefixes', () => {
  it('쉼표 구분 문자열을 공백 제거해 파싱한다', () => {
    expect(parseCommaSeparatedPrefixes('/a/preview, /b/preview ,')).toEqual(['/a/preview', '/b/preview']);
  });

  it('빈 값은 빈 배열을 반환한다', () => {
    expect(parseCommaSeparatedPrefixes(undefined)).toEqual([]);
    expect(parseCommaSeparatedPrefixes('  ')).toEqual([]);
  });
});
