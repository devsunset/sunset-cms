import { describe, expect, it } from 'vitest';

import { DefaultNodeContentsScreen } from './features/default/components/DefaultNodeContentsScreen';
import { createMenuRegistryScreen } from './features/menu/components/MenuRegistryScreen';
import { buildPathPrefixContentHref } from './lib/build-path-prefix-content-href';
import { withPublicPathSuffix } from './lib/public-path-suffix';
import { buildPublishedContentListHref } from './lib/published-content-href';
import { renderPathPrefixNodeScreen } from './PathPrefixNodeScreens';
import {
  getAppScreen,
  isKnownAppScreenBindingRef,
  listAppScreenBindingSelectOptions,
} from './registry';

import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';

const contents = [
  {
    id: 1,
    title: '첫 글',
    slug: 'first post',
    createdAt: '2026-12-01T00:00:00Z',
  },
];
const nodeScreens = [DefaultNodeContentsScreen];
const registryScreens = [
  createMenuRegistryScreen({ label: '제품 소개', path: '/menu1' }),
  createMenuRegistryScreen({ label: '공지사항', path: '/menu2' }),
  createMenuRegistryScreen({ label: '사용설명서', path: '/menu3' }),
  createMenuRegistryScreen({ label: 'FAQ', path: '/menu4' }),
  createMenuRegistryScreen({ label: '메뉴 5', path: '/menu5' }),
];

describe('cms-pages screens', () => {
  it.each(nodeScreens.map((C, i) => [i, C] as const))(
    '노드 목록 화면 %s: 목록·빈 상태·오류를 렌더링한다',
    (_i, Screen) => {
      const { rerender } = render(
        <Screen path="/menu1" nodeName="제품 소개" total={1} contents={contents} />,
      );
      expect(screen.getByRole('heading', { name: '제품 소개' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /첫 글/ })).toHaveAttribute(
        'href',
        '/menu1/first%20post.html',
      );
      rerender(
        <Screen
          path="/menu1"
          total={0}
          contents={[]}
          listError="불러오기 실패"
        />,
      );
      expect(screen.getByText('불러오기 실패')).toBeInTheDocument();
      expect(
        screen.getByText('아직 게시된 콘텐츠가 없습니다.'),
      ).toBeInTheDocument();
    },
  );

  it.each(registryScreens.map((C, i) => [i, C] as const))(
    '레지스트리 화면 %s를 렌더링한다',
    (_i, Screen) => {
      render(<Screen />);
      expect(screen.getByText(/경로로 접속할 때/)).toBeInTheDocument();
    },
  );

  it('경로 prefix 화면 선택과 레지스트리 조회가 동작한다', () => {
    render(
      renderPathPrefixNodeScreen('MENU3', {
        path: '/menu3',
        nodeName: '가이드',
        total: 0,
        contents: [],
      }),
    );
    expect(screen.getByRole('heading', { name: '가이드' })).toBeInTheDocument();
    expect(getAppScreen('MENU1')).not.toBeNull();
    expect(getAppScreen('UNKNOWN')).toBeNull();
    expect(isKnownAppScreenBindingRef('DEFAULT')).toBe(true);
    expect(isKnownAppScreenBindingRef('NOPE')).toBe(false);
    expect(listAppScreenBindingSelectOptions().map((o) => o.value)).toContain(
      'MENU5',
    );
  });

  it('공개 경로 접미사는 중복·루트·끝 슬래시·쿼리를 올바르게 처리한다', () => {
    expect(withPublicPathSuffix('/')).toBe('/');
    expect(withPublicPathSuffix('/menu1')).toBe('/menu1.html');
    expect(withPublicPathSuffix('/menu1.html')).toBe('/menu1.html');
    expect(withPublicPathSuffix('/menu1/')).toBe('/menu1.html');
    expect(withPublicPathSuffix('/search?q=cms')).toBe('/search.html?q=cms');
    expect(withPublicPathSuffix('/menu1#top')).toBe('/menu1.html#top');
    expect(buildPathPrefixContentHref('/menu1/', 'a b')).toBe(
      '/menu1/a%20b.html',
    );
    expect(buildPathPrefixContentHref('/menu1', null)).toBe('/menu1.html');
    expect(buildPublishedContentListHref({ id: 1, slug: null })).toBe(
      '/contents.html',
    );
    expect(
      buildPublishedContentListHref({
        id: 1,
        slug: 'x',
        siteNodePath: '/menu2',
      }),
    ).toBe('/menu2/x.html');
  });
});
