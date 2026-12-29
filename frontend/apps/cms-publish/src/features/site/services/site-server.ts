import { getPublishApiOrigin } from '../../../shared/server/publish-api-origin';
import type { SiteTreeNode } from '../lib/site-tree';
import type { PublicBanner } from '../types/site';

/**
 * 배너·팝업 조회는 부가 요소다. API가 실패해도 화면이 깨지지 않게 빈 목록으로 돌린다.
 * 배너는 서버에서, 팝업은 경로·채널이 클라이언트에서 정해져 BFF(/api/site/popups)를 거친다.
 */
export async function getPublicBanners(
  placement: string,
  locale?: string,
): Promise<PublicBanner[]> {
  try {
    const localeQuery = locale ? `&locale=${encodeURIComponent(locale)}` : '';
    const res = await fetch(
      `${getPublishApiOrigin()}/api/site/banners?placement=${encodeURIComponent(placement)}${localeQuery}`,
      { next: { revalidate: 60, tags: ['cms-banners'] } },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      success?: boolean;
      data?: PublicBanner[];
    };
    return json.success && Array.isArray(json.data) ? json.data : [];
  } catch {
    return [];
  }
}

/**
 * 공개 메뉴 트리(메가메뉴·LNB·사이트맵). 구버전 백엔드처럼 API가 없거나
 * 실패하면 빈 목록을 돌려 레이아웃이 1단계 메뉴만으로 폴백한다.
 */
export async function getSiteTree(): Promise<SiteTreeNode[]> {
  try {
    const res = await fetch(
      `${getPublishApiOrigin()}/api/content/contents/modules/tree`,
      { next: { revalidate: 120, tags: ['cms-content'] } },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      success?: boolean;
      data?: SiteTreeNode[];
    };
    return json.success && Array.isArray(json.data) ? json.data : [];
  } catch {
    return [];
  }
}
