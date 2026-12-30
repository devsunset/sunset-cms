import { describe, expect, it } from 'vitest';

import { LandingScreen } from './features/landing/components/LandingScreen';
import { renderPathPrefixNodeScreen } from './PathPrefixNodeScreens';
import {
  isKnownAppScreenBindingRef,
  listAppScreenBindingSelectOptions,
} from './registry';

import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';

const contents = Array.from({ length: 3 }, (_, i) => ({
  id: i + 1,
  title: `글 ${i + 1}`,
  slug: `post-${i + 1}`,
  createdAt: '2026-12-01T00:00:00Z',
  summary: '요약',
  category: '공지',
}));

describe('대형 사이트 템플릿', () => {
  it('BOARD 템플릿은 게시판 표와 페이지네이션을 렌더링한다', () => {
    render(
      renderPathPrefixNodeScreen('BOARD', {
        path: '/menu2',
        nodeName: '공지사항',
        total: 45,
        page: 0,
        pageSize: 20,
        contents,
      }),
    );
    expect(
      screen.getByRole('columnheader', { name: '번호' }),
    ).toBeInTheDocument();
    expect(screen.getByText('45')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '2' })).toHaveAttribute(
      'href',
      '/menu2.html?page=2',
    );
    expect(screen.getByRole('link', { name: '다음' })).toHaveAttribute(
      'href',
      '/menu2.html?page=2',
    );
  });

  it('binding_params.listStyle이 템플릿 키보다 우선한다', () => {
    render(
      renderPathPrefixNodeScreen('BOARD', {
        path: '/menu2',
        nodeName: '공지사항',
        total: 3,
        contents,
        bindingParams: { listStyle: 'card', title: '카드 공지' },
      }),
    );
    expect(
      screen.getByRole('heading', { name: '카드 공지' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: '번호' })).toBeNull();
  });

  it('SECTION_HUB는 히어로·바로가기·목록을 함께 렌더링한다', () => {
    render(
      renderPathPrefixNodeScreen('SECTION_HUB', {
        path: '/service',
        nodeName: '서비스',
        total: 3,
        contents,
        bindingParams: {
          description: '서비스 안내입니다.',
          quickLinks: [{ label: '예금', href: '/service/deposit' }],
          stats: [{ value: '5종', label: '템플릿' }],
        },
      }),
    );
    expect(screen.getByRole('heading', { name: '서비스' })).toBeInTheDocument();
    expect(screen.getByText('서비스 안내입니다.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /예금/ })).toBeInTheDocument();
    expect(screen.getByText('5종')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /글 1/ })).toBeInTheDocument();
  });

  it('LANDING은 binding_params 문구로 렌더링된다', () => {
    render(
      <LandingScreen
        bindingParams={{
          title: '캠페인 제목',
          features: [{ title: '기능 A', description: '설명 A' }],
        }}
      />,
    );
    expect(
      screen.getByRole('heading', { name: '캠페인 제목' }),
    ).toBeInTheDocument();
    expect(screen.getByText('기능 A')).toBeInTheDocument();
  });

  it('모든 템플릿 화면에 현재 위치 breadcrumb가 나온다', () => {
    const cases = [
      renderPathPrefixNodeScreen('BOARD', {
        path: '/menu2',
        nodeName: '공지사항',
        total: 3,
        contents,
      }),
      renderPathPrefixNodeScreen('SECTION_HUB', {
        path: '/service',
        nodeName: '서비스',
        total: 3,
        contents,
      }),
      <LandingScreen key="landing" nodeName="캠페인" />,
    ];
    for (const element of cases) {
      const { unmount } = render(element);
      const nav = screen.getByRole('navigation', { name: '현재 위치' });
      expect(nav).toBeInTheDocument();
      expect(screen.getByRole('link', { name: '홈' })).toHaveAttribute(
        'href',
        '/',
      );
      unmount();
    }
  });

  it('새 템플릿 키가 작성 화면 선택 목록에 노출된다', () => {
    const values = listAppScreenBindingSelectOptions().map((o) => o.value);
    expect(values).toEqual(
      expect.arrayContaining([
        'LANDING',
        'SECTION_HUB',
        'BOARD',
        'CARD_LIST',
        'GALLERY_LIST',
      ]),
    );
    expect(isKnownAppScreenBindingRef('BOARD')).toBe(true);
  });
});
