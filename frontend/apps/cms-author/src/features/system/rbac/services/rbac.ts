import type { RbacMenuItemResponse } from '@/features/system/rbac/types';

const KNOWN_ICONS = [
  'contents',
  'new',
  'home',
  'content-type',
  'content-category',
  'deploy',
  'assets',
  'asset-list',
  'asset-edit',
  'asset-trash',
  'asset-version',
  'asset-category',
  'site-menus',
  'site-pages',
  'site-banners',
  'site-popups',
  'site-tags',
  'site-authors',
  'site-posts',
  'site-css-themes',
  'site-quality-check',
  'managements-authors',
  'managements-banners',
  'managements-popups',
  'managements-posts',
  'managements-tags',
  'authors',
  'banners',
  'popups',
  'posts',
  'tags',
  'stats-overview',
  'stats-content',
  'stats-users',
  'stats-work',
  'stats-assets',
  'common-codes',
  'access-log',
  'inbox',
  'inbox-approvers',
  'audit',
  'users',
  'rbac',
  'download',
  'geo',
  'site-branding',
  'site-settings',
  'site-consent',
  'system-identity',
  'site-cdn',
  'system-health',
  'system-api-token',
  'site-embed',
] as const;
export type MenuIconKey = (typeof KNOWN_ICONS)[number];

/** 사이드바 그룹 헤더(홈·콘텐츠·리소스 등) 아이콘 — `shellGroupTitleFromDbLabel` 결과 제목 기준 */
export type ShellGroupIconKey =
  | 'home'
  | 'content'
  | 'resource'
  | 'site'
  | 'stats'
  | 'system'
  | 'logs'
  | 'inbox'
  | 'default';

export function groupIconFromLabel(shellTitle: string): ShellGroupIconKey {
  const t = shellTitle.trim();
  if (t === '홈') return 'home';
  if (t === '콘텐츠 작성' || t === '콘텐츠 관리') return 'content';
  if (t === '콘텐츠') return 'content';
  if (t === '자산 관리(DAM)' || t === '자산 관리') return 'resource';
  if (t === '리소스') return 'resource';
  if (t === '사이트 관리') return 'site';
  if (t === '사이트 운영') return 'site';
  if (t === '통계/데이터') return 'stats';
  if (t === '시스템 관리') return 'system';
  if (t === '시스템') return 'system';
  if (t === '로그 관리') return 'logs';
  if (t === '인박스') return 'inbox';
  return 'default';
}

/**
 * `cms_menu.group_label` 값을 사이드바 섹션 제목으로 맞춘다. (표시만 가공; 메뉴 목록은 항상 DB/RBAC 기준)
 */
export function shellGroupTitleFromDbLabel(groupLabel: string): string {
  const t = groupLabel.trim();
  if (t === '콘텐츠 작성' || t === '콘텐츠 관리') return '콘텐츠 관리';
  if (t === '자산 관리(DAM)' || t === '자산 관리') return '자산 관리';
  if (t === '시스템 관리') return '시스템 관리';
  return t;
}

export function parseMenuIconKey(raw: string): MenuIconKey {
  if ((KNOWN_ICONS as readonly string[]).includes(raw)) {
    return raw as MenuIconKey;
  }
  return 'contents';
}

/** 서버가 준 href·icon 으로 현재 경로 활성 여부 (기존 정적 네비와 동일 규칙) */
export function matchAdminMenuPath(pathname: string, href: string, iconKey: MenuIconKey): boolean {
  // 아이콘 키는 확장될 수 있으므로, 경로 매칭은 기본적으로 href 기반으로 처리한다.
  // (콘텐츠/새 콘텐츠처럼 기존에 특수 규칙이 있던 항목만 예외로 둔다.)
  if (iconKey === 'contents') {
    // 신규 작성·스튜디오·Diff도 콘텐츠 메뉴 소속이다. 별도 'new' 메뉴가
    // 시드에 없을 때 활성 메뉴가 사라지지 않게 여기서 받는다.
    // 'new' 메뉴가 함께 있으면 groupMenusForShell이 그쪽을 우선한다.
    return (
      pathname === '/admin/content/contents' ||
      pathname.startsWith('/admin/content/contents/') ||
      pathname === '/admin/content/diff' ||
      pathname.startsWith('/admin/content/diff/')
    );
  }
  if (iconKey === 'new') {
    return (
      pathname === '/admin/content/contents/new' ||
      pathname.startsWith('/admin/content/contents/new/') ||
      pathname.startsWith('/admin/content/contents/studio/')
    );
  }
  if (iconKey === 'content-type') {
    return pathname === '/admin/content/types' || pathname.startsWith('/admin/content/types/');
  }
  if (iconKey === 'content-category') {
    return pathname === '/admin/content/taxonomy' || pathname.startsWith('/admin/content/taxonomy/');
  }
  if (iconKey === 'asset-list') {
    return (
      pathname === '/admin/assets' ||
      pathname.startsWith('/admin/assets/list') ||
      pathname.startsWith('/admin/assets/edit') ||
      pathname === '/admin/assets/version'
    );
  }
  if (iconKey === 'asset-trash') {
    return pathname === '/admin/assets/trash' || pathname.startsWith('/admin/assets/trash/');
  }
  if (iconKey === 'asset-category') {
    return pathname === '/admin/assets/categories/manage' || pathname.startsWith('/admin/assets/categories/');
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** 세션 메뉴 기준 활성 경로 (matchMode 반영). */
export function matchMenuPath(pathname: string, menu: RbacMenuItemResponse): boolean {
  const href = menu.href.trim();
  const mode = menu.matchMode ?? 'PREFIX';
  if (mode === 'EXACT') {
    return pathname === href;
  }
  const icon = parseMenuIconKey(menu.iconKey);
  return matchAdminMenuPath(pathname, href, icon);
}

/**
 * 사이드바에서 맨 위에 오는 단일 링크의 href (`groupMenusForShell` 정렬과 동일).
 * 로그인/루트 진입 시 첫 허용 메뉴 랜딩에 사용한다.
 */
function visibleShellMenus(menus: readonly RbacMenuItemResponse[]): RbacMenuItemResponse[] {
  return [...menus];
}

export function getFirstSidebarMenuHref(menus: readonly RbacMenuItemResponse[]): string | null {
  const visible = visibleShellMenus(menus);
  if (visible.length === 0) {
    return null;
  }
  const sorted = [...visible].sort((a, b) => {
    const ga = a.groupSortOrder ?? 0;
    const gb = b.groupSortOrder ?? 0;
    if (ga !== gb) return ga - gb;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.label.localeCompare(b.label, 'ko');
  });
  const href = sorted[0]?.href?.trim();
  if (href == null || href.length === 0) {
    return null;
  }
  return href;
}

/** API 메뉴 배열 → 사이드바 그룹 (groupSortOrder → 첫 등장 순) */
export function groupMenusForShell(menus: readonly RbacMenuItemResponse[]): ReadonlyArray<{
  readonly title: string;
  readonly groupIcon: ShellGroupIconKey;
  readonly items: ReadonlyArray<{
    readonly href: string;
    readonly label: string;
    readonly icon: MenuIconKey;
    readonly match: (p: string) => boolean;
  }>;
}> {
  const sorted = [...visibleShellMenus(menus)].sort((a, b) => {
    const ga = a.groupSortOrder ?? 0;
    const gb = b.groupSortOrder ?? 0;
    if (ga !== gb) return ga - gb;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.label.localeCompare(b.label, 'ko');
  });
  const order: string[] = [];
  const map = new Map<string, RbacMenuItemResponse[]>();
  for (const m of sorted) {
    const shellTitle = shellGroupTitleFromDbLabel(m.groupLabel);
    if (!map.has(shellTitle)) {
      order.push(shellTitle);
      map.set(shellTitle, []);
    }
    map.get(shellTitle)?.push(m);
  }
  const homeIndex = order.indexOf('홈');
  const statsIndex = order.indexOf('통계/데이터');
  if (homeIndex !== -1 && statsIndex !== -1 && statsIndex !== homeIndex + 1) {
    const [statsTitle] = order.splice(statsIndex, 1);
    order.splice(homeIndex + 1, 0, statsTitle);
  }

  const hasNewMenu = sorted.some((m) => parseMenuIconKey(m.iconKey) === 'new');
  return order.map((title) => ({
    title,
    groupIcon: groupIconFromLabel(title),
    items: (map.get(title) ?? []).map((m) => {
      const icon = parseMenuIconKey(m.iconKey);
      const menuHref = m.href.trim();
      return {
        href: menuHref,
        label: m.label,
        icon,
        match: (p: string) => {
          if (
            hasNewMenu &&
            icon === 'contents' &&
            (p === '/admin/content/contents/new' ||
              p.startsWith('/admin/content/contents/new/') ||
              p.startsWith('/admin/content/contents/studio/'))
          ) {
            return false;
          }
          return matchMenuPath(p, m);
        },
      };
    }),
  }));
}
