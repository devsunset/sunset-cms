'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

import {
  CSS_THEME_PREVIEW_SCOPE_CLASS,
  CSS_THEME_SCOPE_BASE_CSS,
  scopeCssThemeCss,
} from '@/features/site/css-themes/lib/css-theme-scope';
import { fetchResolvedCssThemeCss } from '@/features/site/css-themes/services/css-themes';

/**
 * 오쏘링 미리보기 상속 적용(격리).
 * 미리보기 경로에서 게시물 id를 읽어 게시물 > 메뉴 > 메인 > 전체
 * 우선순위로 실제 적용될 테마 CSS를 받아, 미리보기 래퍼
 * (.sunset-preview-scope) 하위로만 스코프해 적용한다. 관리자 툴바와
 * 나머지 관리자 화면에는 새지 않는다. 게시물을 알 수 없는 초안
 * 미리보기는 전체(SITE) 테마를 상속하고, 실패하면 기본 디자인이다.
 */
function contentIdFromPathname(pathname: string): number | null {
  const patterns = [
    /\/contents\/(\d+)\/preview(?:\/|$)/,
    /\/contents\/preview\/(\d+)(?:\/|$)/,
    /\/contents\/preview\/live-master\/(\d+)(?:\/|$)/,
    /\/contents\/preview\/revision-master\/(\d+)(?:\/|$)/,
  ];
  for (const pattern of patterns) {
    const match = pathname.match(pattern);
    if (match) return Number(match[1]);
  }
  return null;
}

export function CssThemePreviewScope({
  children,
}: Readonly<{ children: ReactNode }>) {
  const pathname = usePathname() ?? '';
  const [cssText, setCssText] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const contentId = contentIdFromPathname(pathname);
    void fetchResolvedCssThemeCss({ contentId }).then((css) => {
      if (!cancelled) setCssText(css);
    });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const scopedCss = cssText
    ? CSS_THEME_SCOPE_BASE_CSS +
      scopeCssThemeCss(cssText.replace(/<\/style/gi, '<\\/style'))
    : null;

  return (
    <div
      className={`${CSS_THEME_PREVIEW_SCOPE_CLASS} flex min-h-0 flex-1 flex-col`}
    >
      {scopedCss ? (
        <style data-sunset-css-theme="inherited-scoped">{scopedCss}</style>
      ) : null}
      {children}
    </div>
  );
}
