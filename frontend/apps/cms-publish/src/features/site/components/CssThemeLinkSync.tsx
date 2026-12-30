'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

import { safeCssThemeUrl } from '../lib/css-theme-target';

export const CSS_THEME_LINK_ID = 'sunset-css-theme';

/**
 * 소프트 내비게이션 때 CSS 테마 링크를 현재 경로 기준으로 다시 해석한다.
 * 루트 레이아웃은 Link 이동에서 다시 렌더되지 않으므로, SSR에서 삽입한
 * <link id="sunset-css-theme">를 이 컴포넌트가 경로마다 갱신한다.
 * 해석 실패 시 기존 링크를 제거해 기본 디자인으로 돌아간다.
 */
export function CssThemeLinkSync({
  initialCssUrl,
}: Readonly<{ initialCssUrl: string | null }>) {
  const pathname = usePathname() ?? '/';
  const firstPathRef = useRef<string | null>(null);

  useEffect(() => {
    // 첫 렌더는 SSR 링크가 이미 현재 경로 기준이라 다시 조회하지 않는다.
    if (firstPathRef.current == null) {
      firstPathRef.current = pathname;
      return;
    }
    if (firstPathRef.current === pathname) return;
    firstPathRef.current = pathname;
    let cancelled = false;
    void (async () => {
      let cssUrl: string | null = null;
      try {
        const res = await fetch(
          `/api/site/css-theme?path=${encodeURIComponent(pathname)}`,
          { cache: 'no-store' },
        );
        if (res.ok) {
          const json = (await res.json()) as {
            data?: { cssUrl?: unknown } | null;
          };
          cssUrl = safeCssThemeUrl(json.data?.cssUrl);
        }
      } catch {
        cssUrl = null;
      }
      if (cancelled) return;
      const existing = document.getElementById(CSS_THEME_LINK_ID);
      if (cssUrl == null) {
        existing?.remove();
        return;
      }
      if (existing instanceof HTMLLinkElement) {
        if (existing.getAttribute('href') !== cssUrl) existing.href = cssUrl;
        return;
      }
      const link = document.createElement('link');
      link.id = CSS_THEME_LINK_ID;
      link.rel = 'stylesheet';
      link.href = cssUrl;
      document.head.appendChild(link);
    })();
    return () => {
      cancelled = true;
    };
  }, [pathname, initialCssUrl]);

  return null;
}
