import { stripLocalePrefix } from './locale';
import { normalizeNodePath, type SiteTreeNode } from './site-tree';

import { stripPublicPathSuffix } from '@sunset/cms-pages';

/**
 * CSS 테마 해석 대상 판정(공개 레이아웃·BFF 공용).
 * - '/'는 메인(HOME)
 * - 메뉴는 현재 경로와 가장 길게 일치하는 사이트 노드(상위 상속은 백엔드)
 * - 게시물은 경로 해석 결과의 contentId(호출부가 채운다)
 * 우선순위 게시물 > 메뉴 > 메인 > 전체는 백엔드 해석이 담당한다.
 */
export type CssThemeTarget = Readonly<{
  home: boolean;
  menuId: number | null;
  contentId: number | null;
}>;

export function normalizeCssThemePath(pathname: string): string {
  const internal = stripPublicPathSuffix(stripLocalePrefix(pathname || '/'));
  return internal.startsWith('/') ? internal : `/${internal}`;
}

export function cssThemeTargetForPath(
  pathname: string,
  siteTree: readonly SiteTreeNode[],
  contentId?: number | null,
  contentMenuId?: number | null,
): CssThemeTarget {
  const path = normalizeCssThemePath(pathname);
  if (path === '/') {
    return { home: true, menuId: null, contentId: null };
  }
  const current = normalizeNodePath(path);
  let menuId: number | null = null;
  let bestLength = -1;
  for (const node of siteTree) {
    const nodePath = normalizeNodePath(node.path);
    if (!nodePath) continue;
    if (
      (current === nodePath || current.startsWith(`${nodePath}/`)) &&
      nodePath.length > bestLength
    ) {
      bestLength = nodePath.length;
      menuId = node.id;
    }
  }
  return {
    home: false,
    menuId: contentMenuId ?? menuId,
    contentId: contentId ?? null,
  };
}

export function cssThemeQuery(target: CssThemeTarget): string {
  const params = new URLSearchParams();
  if (target.contentId != null)
    params.set('contentId', String(target.contentId));
  if (target.menuId != null) params.set('menuId', String(target.menuId));
  if (target.home) params.set('home', 'true');
  const query = params.toString();
  return query ? `?${query}` : '';
}

const CSS_URL_PATTERN = /^\/api\/publish\/css-theme\/[0-9a-f]{64}\.css$/;

/** 백엔드가 준 해시 URL만 허용한다(임의 외부 CSS 주입 방지). */
export function safeCssThemeUrl(value: unknown): string | null {
  return typeof value === 'string' && CSS_URL_PATTERN.test(value)
    ? value
    : null;
}
