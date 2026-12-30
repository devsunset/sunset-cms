import { getPublishApiOrigin } from '../../../shared/server/publish-api-origin';
import { resolvePublishedPath } from '../../content/services/content';
import {
  cssThemeQuery,
  cssThemeTargetForPath,
  normalizeCssThemePath,
  safeCssThemeUrl,
} from '../lib/css-theme-target';
import type { SiteTreeNode } from '../lib/site-tree';

/**
 * 적용 CSS 테마 해석: GET /api/publish/css-theme (게시물 > 메뉴 > 메인 > 전체).
 * 실패하면 null을 돌려 기본 디자인으로 렌더한다(테마 장애가 화면을 막지 않음).
 * 반환 cssUrl은 공개 오리진의 같은 경로 BFF가 본문을 프록시한다.
 */
export async function resolveCssThemeUrlForPath(
  pathname: string,
  siteTree: readonly SiteTreeNode[],
): Promise<string | null> {
  try {
    const path = normalizeCssThemePath(pathname);
    let contentId: number | null = null;
    let contentMenuId: number | null = null;
    if (path !== '/') {
      const { resolved } = await resolvePublishedPath(path);
      contentId = resolved?.content?.id ?? null;
      contentMenuId = resolved?.content?.siteNodeId ?? null;
    }
    const target = cssThemeTargetForPath(
      path,
      siteTree,
      contentId,
      contentMenuId,
    );
    const res = await fetch(
      `${getPublishApiOrigin()}/api/publish/css-theme${cssThemeQuery(target)}`,
      { cache: 'no-store' },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      success?: boolean;
      data?: { cssUrl?: unknown } | null;
    };
    if (!json.success || json.data == null) return null;
    return safeCssThemeUrl(json.data.cssUrl);
  } catch {
    return null;
  }
}
