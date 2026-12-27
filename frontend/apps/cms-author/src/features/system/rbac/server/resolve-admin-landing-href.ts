import { fetchRbacSessionByAuthorCookie } from '@/features/system/rbac/server/fetch-rbac-session';
import { getFirstSidebarMenuHref } from '@/features/system/rbac/services/rbac';

/** 세션은 있으나 허용 메뉴가 없을 때(드묾) — 콘텐츠 URL로 보내면 권한 없이 만료 토스트만 날 수 있어 대시보드로 둔다. */
const EMPTY_MENUS_LANDING_HREF = '/admin';

/**
 * 로그인 직후·루트 등에서 사용: 허용 메뉴 중 사이드바 첫 항목 href.
 *
 * @returns `null` — Author API RBAC를 못 받았을 때(백엔드 세션 없음·API 다운 등). 호출부는 `/login`으로 보낸다.
 */
export async function resolveAdminLandingHref(authorSessionCookie: string): Promise<string | null> {
  const rbac = await fetchRbacSessionByAuthorCookie(authorSessionCookie);
  if (rbac == null) {
    return null;
  }
  const first = getFirstSidebarMenuHref(rbac.menus ?? []);
  if (first == null) {
    return EMPTY_MENUS_LANDING_HREF;
  }
  return first;
}
