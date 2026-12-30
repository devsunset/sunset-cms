import { getFirstSidebarMenuHref } from '@/features/system/rbac/services/rbac';
import { fetchRbacSessionResultByAuthorCookie } from '@/features/system/rbac/services/server/fetch-rbac-session';

/** 세션은 있으나 허용 메뉴가 없을 때(드묾) — 콘텐츠 URL로 보내면 권한 없이 만료 토스트만 날 수 있어 대시보드로 둔다. */
const EMPTY_MENUS_LANDING_HREF = '/admin';

/**
 * 로그인 직후·루트 등에서 사용: 허용 메뉴 중 사이드바 첫 항목 href.
 *
 * @returns `null` — 백엔드가 인증 실패로 거부했을 때만. 호출부는 `/login`으로 보낸다.
 *   백엔드 중단 등 장애(unavailable)에서는 로그인으로 튕기지 않고 관리자 홈에 머물러
 *   셸의 오류 상태(메뉴를 불러오지 못했습니다)를 보여주고 복구 후 새로고침으로 돌아온다.
 */
export async function resolveAdminLandingHref(authorSessionCookie: string): Promise<string | null> {
  const result = await fetchRbacSessionResultByAuthorCookie(authorSessionCookie);
  if (result.kind === 'unauthorized') {
    return null;
  }
  if (result.kind === 'unavailable') {
    return EMPTY_MENUS_LANDING_HREF;
  }
  const first = getFirstSidebarMenuHref(result.session.menus ?? []);
  if (first == null) {
    return EMPTY_MENUS_LANDING_HREF;
  }
  return first;
}
