import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CSS_THEME_PREVIEW_STORAGE_KEY } from '../lib/css-theme-preview';
import { CSS_THEME_LINK_ID, CssThemeLinkSync } from './CssThemeLinkSync';

import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const navMock = vi.hoisted(() => ({ pathname: '/' }));
vi.mock('next/navigation', () => ({
  usePathname: () => navMock.pathname,
}));

const HASH = 'e'.repeat(64);
const APPLIED_HASH = 'f'.repeat(64);

function themeLinkHref(): string | null {
  return (
    document.getElementById(CSS_THEME_LINK_ID)?.getAttribute('href') ?? null
  );
}

describe('CSS 테마 미리보기 강제 적용', () => {
  beforeEach(() => {
    navMock.pathname = '/';
    window.sessionStorage.clear();
    document.getElementById(CSS_THEME_LINK_ID)?.remove();
    window.history.replaceState(null, '', '/');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          data: { cssUrl: `/api/publish/css-theme/${APPLIED_HASH}.css` },
        }),
      })),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('파라미터 해시를 강제 적용하고 보관하며 주소창에서 걷어낸다', async () => {
    window.history.replaceState(null, '', `/?sunsetThemePreview=${HASH}`);
    render(<CssThemeLinkSync initialCssUrl={null} />);

    await waitFor(() =>
      expect(themeLinkHref()).toBe(`/api/publish/css-theme/${HASH}.css`),
    );
    expect(window.sessionStorage.getItem(CSS_THEME_PREVIEW_STORAGE_KEY)).toBe(
      HASH,
    );
    expect(window.location.search).not.toContain('sunsetThemePreview');
    expect(screen.getByText('CSS 테마 미리보기 중')).toBeInTheDocument();
  });

  it('내부 이동에도 보관된 해시가 유지되고 해제하면 적용 테마로 돌아간다', async () => {
    window.sessionStorage.setItem(CSS_THEME_PREVIEW_STORAGE_KEY, HASH);
    const { rerender } = render(<CssThemeLinkSync initialCssUrl={null} />);
    await waitFor(() =>
      expect(themeLinkHref()).toBe(`/api/publish/css-theme/${HASH}.css`),
    );

    navMock.pathname = '/menu1';
    rerender(<CssThemeLinkSync initialCssUrl={null} />);
    expect(themeLinkHref()).toBe(`/api/publish/css-theme/${HASH}.css`);

    await userEvent.click(
      screen.getByRole('button', { name: '미리보기 해제' }),
    );
    await waitFor(() =>
      expect(themeLinkHref()).toBe(
        `/api/publish/css-theme/${APPLIED_HASH}.css`,
      ),
    );
    expect(
      window.sessionStorage.getItem(CSS_THEME_PREVIEW_STORAGE_KEY),
    ).toBeNull();
  });

  it('off 파라미터와 틀린 해시는 강제 적용하지 않는다', async () => {
    window.sessionStorage.setItem(CSS_THEME_PREVIEW_STORAGE_KEY, HASH);
    window.history.replaceState(null, '', '/?sunsetThemePreview=off');
    const { unmount } = render(<CssThemeLinkSync initialCssUrl={null} />);
    await waitFor(() =>
      expect(
        window.sessionStorage.getItem(CSS_THEME_PREVIEW_STORAGE_KEY),
      ).toBeNull(),
    );
    expect(themeLinkHref()).toBeNull();
    unmount();

    window.history.replaceState(
      null,
      '',
      '/?sunsetThemePreview=https://evil.invalid/x.css',
    );
    render(<CssThemeLinkSync initialCssUrl={null} />);
    expect(themeLinkHref()).toBeNull();
    expect(screen.queryByText('CSS 테마 미리보기 중')).not.toBeInTheDocument();
  });
});
