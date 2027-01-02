/**
 * 배치 B 전 화면 동작 검증 — 화면 인벤토리.
 * author page.tsx 71개 + publish page.tsx 7개 (main 592258d 기준 전수).
 * 관리자 메뉴 44종(ADMIN_MENUS)이 전부 AUTHOR_SCREENS에 포함된다.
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
  A('/login/sso', '/login/sso', false),
  A('/api-access', '/api-access', false),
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
  A('/admin/content/contents/trash'),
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
  A('/admin/site/branding'),
  A('/admin/site/cdn'),
  A('/admin/site/consent'),
  A('/admin/site/css-themes'),
  A('/admin/site/embed'),
  A('/admin/site/quality-check'),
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
  A('/admin/system/api-tokens'),
  A('/admin/system/backup'),
  A('/admin/system/code'),
  A('/admin/system/health'),
  A('/admin/system/identity'),
  A('/admin/system/site-settings'),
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
  P('/privacy'),
  P('/search', '/search?q=%EC%84%A4%EC%B9%98'),
  P('/sitemap'),
];

/** 관리자 메뉴 44종 — 메뉴명과 진입 경로. 전부 AUTHOR_SCREENS에 있어야 한다. */
export const ADMIN_MENUS: ReadonlyArray<{ label: string; path: string }> = [
  { label: '대시보드', path: '/admin' },
  { label: '콘텐츠 현황 통계', path: '/admin/stats/content' },
  { label: '콘텐츠 이용 통계', path: '/admin/stats/content-usage' },
  { label: '자산 활용 현황', path: '/admin/stats/assets' },
  { label: '콘텐츠 작성', path: '/admin/content/contents' },
  { label: '콘텐츠 분류 관리', path: '/admin/content/taxonomy' },
  { label: '콘텐츠 발행·취소 관리', path: '/admin/content/deploy' },
  { label: '결재라인 설정', path: '/admin/content/approvers' },
  { label: '콘텐츠 유형 관리', path: '/admin/content/types' },
  { label: '자산 조회', path: '/admin/assets/list' },
  { label: '삭제 관리', path: '/admin/assets/trash' },
  { label: '자산 분류 관리', path: '/admin/assets/categories/manage' },
  { label: '게시물 관리', path: '/admin/site/posts' },
  { label: '팝업 관리', path: '/admin/site/popups' },
  { label: '배너 관리', path: '/admin/site/banners' },
  { label: '태그 관리', path: '/admin/site/tags' },
  { label: '작성자 관리', path: '/admin/site/authors' },
  { label: 'SEO/GEO 메타 설정', path: '/admin/site/seo-geo-settings' },
  { label: '캐시 운영', path: '/admin/site/cache' },
  { label: '검색 운영', path: '/admin/site/search-index' },
  { label: 'GEO 관리', path: '/admin/geo' },
  { label: 'GEO 인용 추적', path: '/admin/geo?tab=citation' },
  { label: 'GEO AI 글쓰기', path: '/admin/geo?tab=ai' },
  { label: 'CSS 테마', path: '/admin/site/css-themes' },
  { label: '링크·접근성 점검', path: '/admin/site/quality-check' },
  { label: '브랜딩', path: '/admin/site/branding' },
  { label: '동의·개인정보', path: '/admin/site/consent' },
  { label: '외부 임베드', path: '/admin/site/embed' },
  { label: 'CDN 캐시 무효화', path: '/admin/site/cdn' },
  { label: '사용자 관리', path: '/admin/system/users' },
  { label: '계정 신청 관리', path: '/admin/system/requests' },
  { label: '권한 관리', path: '/admin/system/rbac/menus' },
  { label: '공통코드 관리', path: '/admin/system/code' },
  { label: '인박스 템플릿 관리', path: '/admin/system/templates' },
  { label: '그룹(테넌트) 관리', path: '/admin/system/groups' },
  { label: '백업·복원', path: '/admin/system/backup' },
  { label: '사이트 설정', path: '/admin/system/site-settings' },
  { label: '사이트 상태 점검', path: '/admin/system/health' },
  { label: 'API 신청·토큰', path: '/admin/system/api-tokens' },
  { label: 'SSO·SCIM 설정', path: '/admin/system/identity' },
  { label: '접근 로그 조회', path: '/admin/logs/access' },
  { label: '작업 로그 조회', path: '/admin/logs/audit-logs' },
  { label: '다운로드 사유 관리', path: '/admin/logs/export-download-logs' },
  { label: '인박스 조회', path: '/admin/notifications' },
];
