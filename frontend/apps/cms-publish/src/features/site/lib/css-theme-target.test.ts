import { describe, expect, it } from 'vitest';

import {
  cssThemeQuery,
  cssThemeTargetForPath,
  safeCssThemeUrl,
} from './css-theme-target';
import type { SiteTreeNode } from './site-tree';

const tree: SiteTreeNode[] = [
  {
    id: 1,
    parentId: null,
    name: '홈',
    path: '',
    nodeRole: null,
    bindingType: null,
    bindingRef: null,
    sortOrder: 0,
  },
  {
    id: 2,
    parentId: 1,
    name: '소개',
    path: 'menu1',
    nodeRole: null,
    bindingType: null,
    bindingRef: null,
    sortOrder: 1,
  },
  {
    id: 3,
    parentId: 2,
    name: '연혁',
    path: 'menu1/history',
    nodeRole: null,
    bindingType: null,
    bindingRef: null,
    sortOrder: 1,
  },
  {
    id: 4,
    parentId: 1,
    name: '공지',
    path: 'menu2',
    nodeRole: null,
    bindingType: null,
    bindingRef: null,
    sortOrder: 2,
  },
];

describe('CSS 테마 해석 대상 판정', () => {
  it('홈은 메인(HOME)으로 판정한다', () => {
    expect(cssThemeTargetForPath('/', tree)).toEqual({
      home: true,
      menuId: null,
      contentId: null,
    });
    expect(cssThemeQuery(cssThemeTargetForPath('/', tree))).toBe('?home=true');
  });

  it('메뉴는 가장 길게 일치하는 노드를 고른다(.html 접미사 제거)', () => {
    expect(cssThemeTargetForPath('/menu1/history.html', tree).menuId).toBe(3);
    expect(cssThemeTargetForPath('/menu1/other', tree).menuId).toBe(2);
    expect(cssThemeTargetForPath('/search', tree).menuId).toBeNull();
  });

  it('게시물은 contentId와 소속 메뉴를 함께 넘긴다', () => {
    const target = cssThemeTargetForPath('/menu2/notice-1', tree, 99, 4);
    expect(target).toEqual({ home: false, menuId: 4, contentId: 99 });
    expect(cssThemeQuery(target)).toBe('?contentId=99&menuId=4');
  });

  it('해시 URL만 허용한다', () => {
    const hash = 'a'.repeat(64);
    expect(safeCssThemeUrl(`/api/publish/css-theme/${hash}.css`)).toBe(
      `/api/publish/css-theme/${hash}.css`,
    );
    expect(safeCssThemeUrl('https://evil.invalid/x.css')).toBeNull();
    expect(safeCssThemeUrl('/api/publish/css-theme/../secret.css')).toBeNull();
    expect(safeCssThemeUrl(null)).toBeNull();
  });
});
