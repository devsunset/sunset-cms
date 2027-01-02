import { describe, expect, it } from 'vitest';

import {
  buildCssThemeScopeStatus,
  buildLivePreviewUrl,
  buildQuickNavItems,
  compareGalleryItems,
  extractCssThemeHash,
  normalizePreviewPath,
  resolvePublishOrigin,
} from '@/features/site/css-themes/lib/css-theme-live-preview';
import type { CssThemeItem } from '@/features/site/css-themes/types';

const HASH = 'c'.repeat(64);

describe('테마 해시 추출', () => {
  it('contentHash와 cssUrl에서 해시를 뽑는다', () => {
    expect(extractCssThemeHash(HASH)).toBe(HASH);
    expect(extractCssThemeHash(`/api/publish/css-theme/${HASH}.css`)).toBe(
      HASH,
    );
  });

  it('형식이 틀리면 null이다', () => {
    expect(extractCssThemeHash(null)).toBeNull();
    expect(extractCssThemeHash('https://evil.invalid/x.css')).toBeNull();
    expect(extractCssThemeHash('C'.repeat(64))).toBeNull();
  });
});

describe('공개 사이트 origin 유도', () => {
  it('환경값이 있으면 그 origin을 쓴다', () => {
    expect(
      resolvePublishOrigin(
        'https://www.example.com/some/path',
        'http://localhost:3001/admin',
      ),
    ).toBe('https://www.example.com');
  });

  it('환경값이 없으면 관리 포트 3001을 공개 포트 3000으로 바꾼다', () => {
    expect(resolvePublishOrigin('', 'http://localhost:3001/admin')).toBe(
      'http://localhost:3000',
    );
    expect(
      resolvePublishOrigin(undefined, 'http://192.168.0.10:3001/admin'),
    ).toBe('http://192.168.0.10:3000');
  });

  it('그 외 포트·잘못된 환경값은 현재 origin을 유지한다', () => {
    expect(resolvePublishOrigin(null, 'https://cms.example.com/admin')).toBe(
      'https://cms.example.com',
    );
    expect(
      resolvePublishOrigin('not a url', 'http://localhost:3001/admin'),
    ).toBe('http://localhost:3000');
    expect(
      resolvePublishOrigin('javascript:alert(1)', 'http://localhost:8080/a'),
    ).toBe('http://localhost:8080');
  });
});

describe('미리보기 URL', () => {
  it('경로에 해시 파라미터를 붙인다', () => {
    expect(buildLivePreviewUrl('http://localhost:3000', '/', HASH)).toBe(
      `http://localhost:3000/?sunsetThemePreview=${HASH}`,
    );
    expect(
      buildLivePreviewUrl('http://localhost:3000', 'menu1', HASH),
    ).toContain('/menu1?sunsetThemePreview=');
  });

  it('외부 URL 경로는 메인으로 막는다', () => {
    expect(normalizePreviewPath('https://evil.invalid/x')).toBe('/');
    expect(normalizePreviewPath('//evil.invalid/x')).toBe('/');
    expect(normalizePreviewPath('')).toBe('/');
    expect(normalizePreviewPath('menu1/history')).toBe('/menu1/history');
  });
});

describe('빠른 이동 구성', () => {
  const menus = [
    { id: 3, name: '연혁', path: 'menu1/history', label: '연혁' },
    { id: 2, name: '소개', path: 'menu1', label: '소개' },
    { id: 4, name: '공지', path: '/menu2', label: '공지' },
    { id: 5, name: '홈', path: '/', label: '홈' },
  ];

  it('메인 + 얕은 메뉴 + 게시물 예시 순으로 만든다', () => {
    const items = buildQuickNavItems({
      menus,
      post: { title: '첫 글', slug: 'first', path: '/menu2/first' },
    });
    expect(items[0]).toEqual({ kind: 'MAIN', label: '메인', path: '/' });
    expect(items.map((item) => item.label)).toEqual([
      '메인',
      '소개',
      '공지',
      '연혁',
      '게시물 · 첫 글',
    ]);
    expect(items.at(-1)?.path).toBe('/menu2/first');
  });

  it('조회 실패 시 기본 경로로 채운다', () => {
    const items = buildQuickNavItems({ menus: [], post: null });
    expect(items.map((item) => item.kind)).toEqual(['MAIN', 'POST']);
    expect(items[1].label).toBe('전체 게시물');
    expect(items[1].path).toContain('/contents');
  });
});

describe('갤러리 정렬', () => {
  it('적용 중 테마가 먼저 온다', () => {
    const items = [
      { applied: false, name: '가', updatedAt: '2026-01-02' },
      { applied: true, name: '나', updatedAt: '2026-01-01' },
      { applied: false, name: '다', updatedAt: '2026-01-03' },
    ];
    expect(
      [...items]
        .sort((a, b) => compareGalleryItems(a, b, 'RECENT'))
        .map((item) => item.name),
    ).toEqual(['나', '다', '가']);
    expect(
      [...items]
        .sort((a, b) => compareGalleryItems(a, b, 'NAME'))
        .map((item) => item.name),
    ).toEqual(['나', '가', '다']);
  });
});

function theme(
  id: number,
  name: string,
  applications: CssThemeItem['applications'],
): CssThemeItem {
  return {
    id,
    name,
    cssText: ':root {}',
    source: 'MANUAL',
    versionNo: id,
    applications,
  };
}

describe('범위별 적용 현황', () => {
  it('직접 적용·상속·기본 디자인을 구분한다', () => {
    const all = theme(1, '전체 테마', [
      { scope: 'ALL', appliedAt: '2026-01-01T00:00:00Z' },
    ]);
    const menu = theme(2, '메뉴 테마', [
      { scope: 'MENU', targetId: 9, targetKey: '9', targetLabel: '소개' },
    ]);
    const status = buildCssThemeScopeStatus([all, menu]);
    expect(status.map((row) => row.scope)).toEqual([
      'ALL',
      'MAIN',
      'MENU',
      'POST',
    ]);
    expect(status[0].entries[0].theme.name).toBe('전체 테마');
    expect(status[0].entries[0].appliedAt).toBe('2026-01-01T00:00:00Z');
    // 메인은 직접 적용이 없어 전체 테마를 상속받는다.
    expect(status[1].entries).toEqual([]);
    expect(status[1].inheritedTheme?.name).toBe('전체 테마');
    expect(status[2].entries[0].targetLabel).toBe('소개');
    expect(status[3].inheritedTheme?.name).toBe('전체 테마');
  });

  it('아무것도 적용되지 않으면 전부 기본 디자인이다', () => {
    const status = buildCssThemeScopeStatus([]);
    expect(
      status.every(
        (row) => row.entries.length === 0 && row.inheritedTheme == null,
      ),
    ).toBe(true);
  });
});
