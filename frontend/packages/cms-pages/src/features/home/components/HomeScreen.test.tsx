import { describe, expect, it, vi } from 'vitest';

import { HomeScreen } from './HomeScreen';

import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';

vi.mock('../hooks/use-home-screen-model', () => ({
  useHomeScreenModel: () => ({
    contents: [],
    menus: [],
    hasContents: false,
    error: null,
  }),
}));

describe('HomeScreen hero binding_params', () => {
  it('기본값은 기존 히어로 문구를 표시한다', () => {
    render(<HomeScreen bindingParams={{ title: 'SUNSET CMS' }} />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'SUNSET CMS' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: '처음 시작하기' }).length).toBeGreaterThan(0);
  });

  it('운영자 지정 제목·부제·설명·CTA·이미지를 표시한다', () => {
    const { container } = render(
      <HomeScreen
        bindingParams={{
          eyebrow: '우리 회사',
          title: '우리 회사 CMS',
          subtitle: '한 흐름으로 관리하세요',
          description: '운영자가 바꾼 설명입니다.',
          heroImageUrl: '/assets/1fe2f2895f8f8523ee4d35ada57a3b1a/hero.jpg',
          ctaLabel: '가이드 보기',
          ctaHref: '/menu3',
          secondaryLabel: '소개 보기',
          secondaryHref: '/menu1',
        }}
      />,
    );
    expect(
      screen.getByRole('heading', { level: 1, name: '우리 회사 CMS' }),
    ).toBeInTheDocument();
    expect(screen.getByText('우리 회사')).toBeInTheDocument();
    expect(screen.getByText('한 흐름으로 관리하세요')).toBeInTheDocument();
    expect(screen.getByText('운영자가 바꾼 설명입니다.')).toBeInTheDocument();
    // 히어로 + 하단 CTA 밴드가 같은 주 CTA를 쓴다.
    const ctaLinks = screen
      .getAllByRole('link', { name: '가이드 보기' })
      .filter((link) => link.getAttribute('href')?.includes('/menu3'));
    // 히어로 + 하단 CTA 밴드 2곳이 운영자 지정 CTA를 쓴다.
    expect(ctaLinks.length).toBeGreaterThanOrEqual(2);
    expect(
      screen.getByRole('link', { name: '소개 보기' }).getAttribute('href'),
    ).toContain('/menu1');
    expect(container.querySelector('img')).toHaveAttribute(
      'src',
      '/assets/1fe2f2895f8f8523ee4d35ada57a3b1a/hero.jpg',
    );
  });
});
