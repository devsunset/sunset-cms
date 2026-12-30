import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppScreenPage } from '../../content/components/AppScreenPage';
import { ContentHitRecorder } from '../../content/components/ContentHitRecorder';
import { ContentJsonLd } from '../../content/components/ContentJsonLd';
import { SearchPage } from '../../search/components/SearchPage';
import { BannerSlot } from './BannerSlot';
import { PopupModal } from './PopupModal';

import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const bannerMock = vi.hoisted(() => ({ banners: [] as unknown[] }));
vi.mock('../services/site-server', () => ({
  getPublicBanners: async () => bannerMock.banners,
}));
vi.mock('../services/locale-server', () => ({
  getSiteLocale: async () => 'ko',
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/menu1.html',
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

const popup = {
  id: 1,
  title: '공지 팝업',
  channel: 'WEB',
  targetPath: null,
  contentType: 'HTML',
  bodyText: '팝업 본문',
  imageUrl: null,
  linkUrl: null,
  openInNewWindow: false,
  hideForDay: true,
  dismissPolicy: 'ONE_DAY',
  dismissDays: null,
  priority: 1,
  exposeTo: null,
};

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('publish components', () => {
  it('팝업 표시·하루 숨김·다음 팝업 전환', async () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as never;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          success: true,
          data: [
            popup,
            { ...popup, id: 2, title: '두 번째 팝업', bodyText: '둘째 본문' },
          ],
        }),
      })),
    );
    render(<PopupModal />);
    expect(
      await screen.findByRole('dialog', { name: '공지 팝업' }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /오늘 하루/ }));
    expect(
      await screen.findByRole('dialog', { name: '두 번째 팝업' }),
    ).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('팝업 API 실패 시 아무것도 띄우지 않는다', async () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as never;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, json: async () => ({}) })),
    );
    render(<PopupModal />);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('조회수는 유효한 ID만 1회 기록한다', async () => {
    const sendBeacon = vi.fn(() => true);
    Object.defineProperty(window.navigator, 'sendBeacon', {
      value: sendBeacon,
      configurable: true,
    });
    const { rerender } = render(<ContentHitRecorder contentId={5} />);
    rerender(<ContentHitRecorder contentId={5} />);
    await waitFor(() => expect(sendBeacon).toHaveBeenCalledTimes(1));
    rerender(<ContentHitRecorder contentId={0} />);
    await new Promise((r) => setTimeout(r, 10));
    expect(sendBeacon).toHaveBeenCalledTimes(1);
  });

  it('JSON-LD 스크립트를 안전하게 렌더링한다', () => {
    const { container } = render(
      <ContentJsonLd
        slug="hello"
        content={{
          title: '제목 </script><script>alert(1)</script>',
          createdAt: '2026-12-01T00:00:00Z',
          publishedAt: '2026-12-02T00:00:00Z',
          metadata: {},
        }}
      />,
    );
    const script = container.querySelector(
      'script[type="application/ld+json"]',
    );
    expect(script).not.toBeNull();
    expect(script!.textContent).not.toContain('</script><script>');
    expect(() => JSON.parse(script!.textContent ?? '')).not.toThrow();
  });

  it('앱 화면 모듈: 알 수 없는 키는 404, 알려진 키는 렌더링', () => {
    // 내부 플레이스홀더를 노출하지 않고 notFound로 처리한다.
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<AppScreenPage screenKey="UNKNOWN_X" />)).toThrow(
      'NEXT_NOT_FOUND',
    );
    consoleSpy.mockRestore();
    render(<AppScreenPage screenKey="MENU1" />);
    expect(screen.getByText(/소개 메뉴 화면은/)).toBeInTheDocument();
  });

  it('검색 입력·제출·결과·최근 검색어', async () => {
    const body = JSON.stringify({
      success: true,
      data: {
        items: [
          { id: 1, title: '검색 결과 글', slug: 'found', summary: '요약' },
        ],
        total: 1,
      },
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () => body,
        json: async () => JSON.parse(body),
      })),
    );
    render(<SearchPage />);
    await userEvent.type(screen.getByLabelText('검색어'), '공지');
    await userEvent.click(screen.getByRole('button', { name: '검색' }));
    expect(await screen.findByText('1건')).toBeInTheDocument();
    expect(screen.getByText('검색 결과 글')).toBeInTheDocument();
    expect(window.localStorage.getItem('sunset:recent-searches')).toContain(
      '공지',
    );
  });

  it('배너 슬롯: 배너 렌더링과 없음 시 빈 렌더링', async () => {
    bannerMock.banners = [
      {
        id: 1,
        title: '배너 제목',
        placementCode: 'COMMON_TOP',
        imageUrl: null,
        bodyText: '배너 본문',
        linkUrl: '/menu1',
        targetWindow: 'SELF',
        sortOrder: 1,
      },
    ];
    const node = await BannerSlot({ placement: 'COMMON_TOP' });
    render(<>{node}</>);
    expect(screen.getByText('배너 제목')).toBeInTheDocument();
    bannerMock.banners = [];
    expect(await BannerSlot({ placement: 'COMMON_TOP' })).toBeNull();
  });
});
