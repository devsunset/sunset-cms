/**
 * 배치 B 전 화면 동작 검증 — 화면 인벤토리.
 * author page.tsx 57개 + publish page.tsx 5개 (main 49c16d7 기준 전수).
 * {contentId} {slug} {typeId} {requestId}는 시드 데이터로 치환한다.
 */
export interface ScreenDef {
  app: 'author' | 'publish';
  /** page.tsx 기준 라우트 패턴 */
  route: string;
  /** 실제 방문 경로 (플레이스홀더 포함) */
  path: string;
  auth: boolean;
}

const A = (route: string, path = route, auth = true): ScreenDef => ({
  app: 'author',
  route,
  path,
  auth,
});
const P = (route: string, path = route): ScreenDef => ({
  app: 'publish',
  route,
  path,
  auth: false,
});

export const AUTHOR_SCREENS: ScreenDef[] = [
  A('/', '/', false),
  A('/login', '/login', false),
  A('/login/change-password', '/login/change-password', false),
  A('/request-account', '/request-account', false),
  A('/admin'),
  A('/admin/[...slug]', '/admin/verify-b-unknown-screen'),
  A('/admin/assets'),
  A('/admin/assets/categories/manage'),
  A('/admin/assets/edit'),
  A('/admin/assets/list'),
  A('/admin/assets/trash'),
  A('/admin/assets/version'),
  A('/admin/content/approvers'),
  A('/admin/content/contents'),
  A('/admin/content/contents/[id]', '/admin/content/contents/{contentId}'),
  A(
    '/admin/content/contents/[id]/preview',
    '/admin/content/contents/{contentId}/preview',
  ),
  A('/admin/content/contents/new'),
  A('/admin/content/contents/pending'),
  A(
    '/admin/content/contents/preview/[id]',
    '/admin/content/contents/preview/{contentId}',
  ),
  A('/admin/content/contents/preview/editor'),
  A(
    '/admin/content/contents/preview/live-master/[id]',
    '/admin/content/contents/preview/live-master/{contentId}',
  ),
  A(
    '/admin/content/contents/preview/live/[slug]',
    '/admin/content/contents/preview/live/{slug}',
  ),
  A(
    '/admin/content/contents/preview/revision-master/[id]',
    '/admin/content/contents/preview/revision-master/{contentId}',
  ),
  A(
    '/admin/content/contents/preview/revision/[slug]',
    '/admin/content/contents/preview/revision/{slug}',
  ),
  A(
    '/admin/content/contents/studio/[id]',
    '/admin/content/contents/studio/{contentId}',
  ),
  A('/admin/content/deploy'),
  A(
    '/admin/content/diff/contents/[id]',
    '/admin/content/diff/contents/{contentId}',
  ),
  A('/admin/content/taxonomy'),
  A('/admin/content/types'),
  A('/admin/content/types/[id]', '/admin/content/types/{typeId}'),
  A('/admin/content/types/new'),
  A('/admin/geo'),
  A('/admin/logs/access'),
  A('/admin/logs/audit-logs'),
  A('/admin/logs/export-download-logs'),
  A('/admin/notifications'),
  A('/admin/site/authors'),
  A('/admin/site/banners'),
  A('/admin/site/cache'),
  A('/admin/site/popups'),
  A('/admin/site/posts'),
  A('/admin/site/search-index'),
  A('/admin/site/seo-geo-settings'),
  A('/admin/site/tags'),
  A('/admin/stats/assets'),
  A('/admin/stats/content'),
  A('/admin/stats/content-usage'),
  A('/admin/system/code'),
  A('/admin/system/groups'),
  A('/admin/system/rbac/menus'),
  A('/admin/system/requests'),
  A('/admin/system/requests/[id]', '/admin/system/requests/{requestId}'),
  A('/admin/system/templates'),
  A('/admin/system/users'),
  A('/admin/system/users/[id]', '/admin/system/users/admin'),
  A('/admin/system/users/me'),
  A('/admin/system/users/new'),
];

export const PUBLISH_SCREENS: ScreenDef[] = [
  P('/'),
  P('/[...slug]', '/{slug}'),
  P('/contents'),
  P('/contents/[slug]', '/contents/{slug}'),
  P('/search', '/search?q=%EC%84%A4%EC%B9%98'),
];
