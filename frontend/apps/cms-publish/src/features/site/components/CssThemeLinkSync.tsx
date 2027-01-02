'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

import {
  CSS_THEME_PREVIEW_PARAM,
  CSS_THEME_PREVIEW_STORAGE_KEY,
  cssThemePreviewUrl,
  resolveCssThemePreview,
} from '../lib/css-theme-preview';
import { safeCssThemeUrl } from '../lib/css-theme-target';
import { pageStrings } from '../lib/locale';
import { useClientSiteLocale } from '../lib/use-client-locale';

export const CSS_THEME_LINK_ID = 'sunset-css-theme';

function applyCssThemeLink(cssUrl: string | null) {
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
}

function readStoredPreviewHash(): string | null {
  try {
    return window.sessionStorage.getItem(CSS_THEME_PREVIEW_STORAGE_KEY);
  } catch {
    return null;
  }
}

function storePreviewHash(hash: string | null) {
  try {
    if (hash) {
      window.sessionStorage.setItem(CSS_THEME_PREVIEW_STORAGE_KEY, hash);
    } else {
      window.sessionStorage.removeItem(CSS_THEME_PREVIEW_STORAGE_KEY);
    }
  } catch {
    // 저장소가 막힌 환경에서는 현재 문서에서만 미리보기가 유지된다.
  }
}

/** 주소창에서 미리보기 파라미터만 걷어낸다(다른 파라미터·해시는 유지). */
function stripPreviewParam() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(CSS_THEME_PREVIEW_PARAM)) return;
  url.searchParams.delete(CSS_THEME_PREVIEW_PARAM);
  window.history.replaceState(
    window.history.state,
    '',
    `${url.pathname}${url.search}${url.hash}`,
  );
}

/**
 * 소프트 내비게이션 때 CSS 테마 링크를 현재 경로 기준으로 다시 해석한다.
 * 루트 레이아웃은 Link 이동에서 다시 렌더되지 않으므로, SSR에서 삽입한
 * <link id="sunset-css-theme">를 이 컴포넌트가 경로마다 갱신한다.
 * 해석 실패 시 기존 링크를 제거해 기본 디자인으로 돌아간다.
 *
 * 미리보기 모드(`?sunsetThemePreview=<64hex 해시>`): 범위 적용과 무관하게
 * 그 해시의 테마를 강제 적용하고 sessionStorage에 보관해 내부 링크
 * 이동에도 유지한다. `?sunsetThemePreview=off`나 하단 배지의 해제로 끈다.
 */
export function CssThemeLinkSync({
  initialCssUrl,
}: Readonly<{ initialCssUrl: string | null }>) {
  const pathname = usePathname() ?? '/';
  const strings = pageStrings(useClientSiteLocale());
  const firstPathRef = useRef<string | null>(null);
  // 응답 순서 가드: 경로를 빠르게 오가면 늦은 응답이 최신 테마를 덮는다.
  const resolveSeqRef = useRef(0);
  const previewHashRef = useRef<string | null>(null);
  const [previewHash, setPreviewHash] = useState<string | null>(null);

  const resolveAppliedTheme = useCallback(async (path: string) => {
    const seq = ++resolveSeqRef.current;
    let cssUrl: string | null = null;
    try {
      const res = await fetch(
        `/api/site/css-theme?path=${encodeURIComponent(path)}`,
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
    // 더 새로운 경로 해석이 시작됐거나 조회 중 미리보기가 켜졌으면 덮지 않는다.
    if (seq !== resolveSeqRef.current) return;
    if (previewHashRef.current != null) return;
    applyCssThemeLink(cssUrl);
  }, []);

  // 첫 마운트: 미리보기 파라미터·보관값을 해석해 강제 적용한다.
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get(
      CSS_THEME_PREVIEW_PARAM,
    );
    const resolution = resolveCssThemePreview(param, readStoredPreviewHash());
    storePreviewHash(resolution.store);
    previewHashRef.current = resolution.hash;
    setPreviewHash(resolution.hash);
    if (param != null) stripPreviewParam();
    if (resolution.hash != null) {
      resolveSeqRef.current += 1;
      applyCssThemeLink(cssThemePreviewUrl(resolution.hash));
    }
    // 마운트 시 한 번만 해석한다. 이후 경로는 아래 effect가 담당한다.
  }, []);

  useEffect(() => {
    // 미리보기 중에는 경로가 바뀌어도 강제 테마를 그대로 유지한다.
    if (previewHashRef.current != null) {
      applyCssThemeLink(cssThemePreviewUrl(previewHashRef.current));
      firstPathRef.current = pathname;
      return;
    }
    // 첫 렌더는 SSR 링크가 이미 현재 경로 기준이라 다시 조회하지 않는다.
    if (firstPathRef.current == null) {
      firstPathRef.current = pathname;
      return;
    }
    if (firstPathRef.current === pathname) return;
    firstPathRef.current = pathname;
    void resolveAppliedTheme(pathname);
  }, [pathname, initialCssUrl, resolveAppliedTheme]);

  const stopPreview = useCallback(() => {
    previewHashRef.current = null;
    setPreviewHash(null);
    storePreviewHash(null);
    stripPreviewParam();
    void resolveAppliedTheme(window.location.pathname);
  }, [resolveAppliedTheme]);

  if (previewHash == null) return null;

  return (
    <div
      role="status"
      style={{
        position: 'fixed',
        left: 16,
        bottom: 16,
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '8px 8px 8px 14px',
        borderRadius: 999,
        background: 'rgba(17, 24, 39, 0.92)',
        color: '#fff',
        fontSize: 13,
        fontWeight: 600,
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.28)',
      }}
    >
      <span>{strings.cssPreviewing}</span>
      <button
        type="button"
        onClick={stopPreview}
        style={{
          border: 0,
          borderRadius: 999,
          padding: '4px 10px',
          background: 'rgba(255, 255, 255, 0.16)',
          color: '#fff',
          fontSize: 12,
          fontWeight: 700,
          cursor: 'pointer',
        }}
      >
        {strings.cssPreviewStop}
      </button>
    </div>
  );
}
