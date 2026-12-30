import { describe, expect, it } from 'vitest';

import {
  buildSiteMenuTree,
  findCurrentSection,
  findMenuTrail,
  type SiteTreeNode,
} from './site-tree';

const nodes: SiteTreeNode[] = [
  {
    id: 1,
    parentId: null,
    name: '홈',
    path: '',
    nodeRole: 'FOLDER',
    bindingType: 'APP_SCREEN',
    bindingRef: 'HOME_MAIN',
    sortOrder: 0,
  },
  {
    id: 2,
    parentId: 1,
    name: '소개',
    path: 'menu1',
    nodeRole: 'LEAF_MODULE',
    bindingType: 'APP_SCREEN',
    bindingRef: 'MENU1',
    sortOrder: 1,
  },
  {
    id: 3,
    parentId: 1,
    name: '서비스',
    path: 'service',
    nodeRole: 'FOLDER',
    bindingType: 'APP_SCREEN',
    bindingRef: 'SECTION_HUB',
    sortOrder: 2,
  },
  {
    id: 4,
    parentId: 3,
    name: '예금',
    path: 'service/deposit',
    nodeRole: 'LEAF_MODULE',
    bindingType: 'APP_SCREEN',
    bindingRef: 'BOARD',
    sortOrder: 1,
  },
  {
    id: 5,
    parentId: 4,
    name: '정기예금',
    path: 'service/deposit/fixed',
    nodeRole: 'LEAF_CMS',
    bindingType: 'CMS_CONTENT',
    bindingRef: '10',
    sortOrder: 1,
  },
  {
    id: 6,
    parentId: 1,
    name: '외부',
    path: 'external',
    nodeRole: 'REDIRECT',
    bindingType: 'EXTERNAL_URL',
    bindingRef: 'https://example.com',
    sortOrder: 3,
  },
];

describe('buildSiteMenuTree', () => {
  it('폴더 섹션과 3단계까지 조립하고 외부 링크를 구분한다', () => {
    const tree = buildSiteMenuTree(nodes);
    expect(tree.map((n) => n.name)).toEqual(['소개', '서비스', '외부']);
    expect(tree[1].children[0].name).toBe('예금');
    expect(tree[1].children[0].children[0].href).toBe(
      '/service/deposit/fixed.html',
    );
    expect(tree[2].external).toBe(true);
    expect(tree[2].href).toBe('https://example.com');
  });

  it('언어별 메뉴 이름(nameI18n)을 적용하고 없으면 기본 이름을 쓴다', () => {
    const localized = nodes.map((node) =>
      node.name === '소개' ? { ...node, nameI18n: { en: 'About' } } : node,
    );
    expect(buildSiteMenuTree(localized, 'en').map((n) => n.name)).toEqual([
      'About',
      '서비스',
      '외부',
    ]);
    expect(buildSiteMenuTree(localized, 'ko')[0].name).toBe('소개');
    expect(buildSiteMenuTree(localized, 'en')[0].href).toBe('/menu1.html');
    expect(buildSiteMenuTree(localized, 'en')[2].href).toBe(
      'https://example.com',
    );
  });

  it('빈 목록은 빈 트리다', () => {
    expect(buildSiteMenuTree([])).toEqual([]);
  });
});

describe('findCurrentSection / findMenuTrail', () => {
  const tree = buildSiteMenuTree(nodes);
  it('현재 경로의 섹션과 trail을 찾는다', () => {
    expect(findCurrentSection(tree, '/service/deposit/fixed.html')?.name).toBe(
      '서비스',
    );
    expect(
      findMenuTrail(tree, '/service/deposit.html').map((n) => n.name),
    ).toEqual(['서비스', '예금']);
    expect(findCurrentSection(tree, '/en/service/deposit.html')?.name).toBe(
      '서비스',
    );
    expect(
      findMenuTrail(tree, '/ko/service/deposit/fixed.html').map((n) => n.name),
    ).toEqual(['서비스', '예금', '정기예금']);
    expect(findCurrentSection(tree, '/')).toBeNull();
    expect(findMenuTrail(tree, '/unknown')).toEqual([]);
  });
});
