import type { RbacMenuItemResponse } from '@/features/system/rbac/types';

/**
 * 본문 상단 제목·설명은 기본적으로 `getAdminPageHeading` → 세션 메뉴(DB `cms_menu`)가 우선이다.
 * 아래 배열은 (1) 자산 하위 경로 우선 규칙, (2) RBAC API 실패·메뉴 비어 있음 시 폴백용이다.
 * 사이드바는 `AdminLayout`에서 동일하게 세션 메뉴 우선, 실패 시 정적 NAV 폴백.
 */
const STATIC_HEADINGS_FULL: readonly { href: string; label: string; description: string }[] = [
  { href: '/admin/system/users/me', label: '내정보', description: '내 정보를 확인합니다.' },
  { href: '/admin/content/contents', label: '콘텐츠 작성', description: '콘텐츠를 작성하고 관리합니다.' },
  {
    href: '/admin/content/taxonomy',
    label: '콘텐츠 분류 관리',
    description: '콘텐츠 분류를 관리합니다.',
  },
  { href: '/admin/content/contents/new', label: '새 콘텐츠', description: '새 콘텐츠를 작성합니다.' },
  {
    href: '/admin/assets',
    label: '자산 조회',
    description: '자산을 등록하고 조회, 수정합니다. 삭제된 자산은 삭제 관리에서 복구·영구 삭제하세요.',
  },
  {
    href: '/admin/assets/list',
    label: '자산 조회',
    description: '자산을 등록하고 조회, 수정합니다. 삭제된 자산은 삭제 관리에서 복구·영구 삭제하세요.',
  },
  {
    href: '/admin/assets/categories',
    label: '자산 분류 관리',
    description: '자산 분류를 관리합니다.',
  },
  {
    href: '/admin/assets/edit',
    label: '파일 추가',
    description: '자산 업로드 화면으로 이동합니다.',
  },
  {
    href: '/admin/assets/trash',
    label: '삭제 관리',
    description: '삭제된 자산을 관리합니다.',
  },
  {
    href: '/admin/assets/version',
    label: '버전',
    description: '자산 버전을 확인합니다.',
  },
  { href: '/admin/system/users', label: '사용자 관리', description: '사용자를 관리합니다.' },
  {
    href: '/admin/system/identity',
    label: 'SSO·SCIM 설정',
    description: 'OIDC 싱글사인온과 SCIM 사용자 프로비저닝을 설정합니다. 설정했을 때만 동작합니다.',
  },
  {
    href: '/admin/site/cdn',
    label: 'CDN 캐시 무효화',
    description: '발행 시 CDN purge 웹훅을 발송하고 발송 이력을 확인합니다.',
  },
  {
    href: '/admin/system/health',
    label: '사이트 상태 점검',
    description: 'DB·Redis·검색·스토리지·worker·공개/관리자 응답을 실제로 점검합니다.',
  },
  {
    href: '/admin/system/api-tokens',
    label: 'API 신청·토큰',
    description: '외부 API 사용 신청을 승인하고 토큰 발급·회수·사용량을 관리합니다.',
  },
  {
    href: '/admin/site/embed',
    label: '외부 임베드',
    description: '발행 콘텐츠를 외부 사이트에 임베드하는 코드와 헤드리스 JSON을 제공합니다.',
  },
  {
    href: '/admin/system/backup',
    label: '백업·복원',
    description: '콘텐츠와 자산 메타데이터를 파일로 백업하고 검증·미리보기 후 복원합니다.',
  },
  { href: '/admin/system/rbac/menus', label: '메뉴·권한 관리', description: '메뉴·권한을 관리합니다.' },
  {
    href: '/admin/logs/access',
    label: '접근 로그 조회',
    description: '접근 로그를 조회합니다.',
  },
  {
    href: '/admin/logs/audit-logs',
    label: '작업 로그 조회',
    description: '작업 로그를 조회합니다.',
  },
  {
    href: '/admin/logs/export-download-logs',
    label: '다운로드 사유 관리',
    description: '다운로드 이력을 조회합니다.',
  },
  {
    href: '/admin/system/requests',
    label: '계정 신청',
    description: '비로그인 계정 신청을 검토합니다.',
  },
  {
    href: '/admin/system/code',
    label: '공통코드 관리',
    description: '공통코드를 관리합니다.',
  },
  {
    href: '/admin/system/groups',
    label: '그룹(테넌트) 관리',
    description: '사용자 소속과 자산 저장소를 나누는 그룹(테넌트)을 관리합니다.',
  },
  {
    href: '/admin/site/seo-geo-settings',
    label: 'SEO/GEO 메타 설정',
    description: 'SEO/GEO 메타 정책 및 robots/ai/llm/sitemap 설정을 관리합니다.',
  },
  {
    href: '/admin/geo',
    label: 'GEO 운영',
    description: '콘텐츠별 GEO 점수·JSON-LD·AI 인용률·AI 글쓰기를 관리합니다.',
  },
  {
    href: '/admin/site/cache',
    label: '캐시 운영',
    description: 'Publish 공개 콘텐츠 캐시 무효화를 관리합니다.',
  },
  {
    href: '/admin/site/search-index',
    label: '검색 운영',
    description: 'Publish 검색 인덱스 재색인 작업을 수행합니다.',
  },
  {
    href: '/admin/content/deploy',
    label: '콘텐츠 발행·취소 관리',
    description: '콘텐츠 발행 및 발행 취소 신청을 결재합니다.',
  },
  {
    href: '/admin/site/posts',
    label: '게시물 관리',
    description: '게시물을 관리합니다.',
  },
  {
    href: '/admin/site/popups',
    label: '팝업 관리',
    description: '팝업을 관리합니다.',
  },
  {
    href: '/admin/site/banners',
    label: '배너 관리',
    description: '배너를 관리합니다.',
  },
  {
    href: '/admin/site/tags',
    label: '태그 관리',
    description: '태그를 관리합니다.',
  },
  {
    href: '/admin/site/authors',
    label: '작성자 관리',
    description: '작성자를 관리합니다.',
  },
  {
    href: '/admin/content/approvers',
    label: '결재자 설정',
    description: '결재자를 설정합니다.',
  },
  {
    href: '/admin/notifications',
    label: '인박스 조회',
    description: '알림을 조회합니다.',
  },
  {
    href: '/admin/content/types',
    label: '콘텐츠 유형 관리',
    description: '콘텐츠 템플릿을 관리합니다.',
  },
];

const STATIC_HEADINGS_STANDARD = STATIC_HEADINGS_FULL.filter(
  (e) =>
    e.href === '/admin/system/users/me' ||
    (!e.href.startsWith('/admin/system/users') &&
      !e.href.startsWith('/admin/system/rbac') &&
      !e.href.startsWith('/admin/logs') &&
      !e.href.startsWith('/admin/logs/audit-logs') &&
      !e.href.startsWith('/admin/logs/export-download-logs') &&
      !e.href.startsWith('/admin/system/requests')),
);

/** 현재 경로에 가장 잘 맞는 메뉴(긴 href 우선). matchMode EXACT 이면 href 일치만. */
export function findMenuForPath(
  pathname: string,
  menus: readonly RbacMenuItemResponse[],
): RbacMenuItemResponse | null {
  const sorted = [...menus].sort((a, b) => b.href.length - a.href.length);
  for (const m of sorted) {
    const href = m.href.trim();
    const mode = m.matchMode ?? 'PREFIX';
    if (mode === 'EXACT') {
      if (pathname === href) {
        return m;
      }
      continue;
    }
    if (pathname === href) {
      return m;
    }
    if (href !== '/' && pathname.startsWith(`${href}/`)) {
      return m;
    }
  }
  return null;
}

function findStaticHeading(
  pathname: string,
  list: readonly { href: string; label: string; description: string }[],
): { label: string; description: string } | null {
  const sorted = [...list].sort((a, b) => b.href.length - a.href.length);
  for (const e of sorted) {
    if (pathname === e.href) {
      return { label: e.label, description: e.description };
    }
    if (e.href !== '/' && pathname.startsWith(`${e.href}/`)) {
      return { label: e.label, description: e.description };
    }
  }
  return null;
}

/** 사이드바 상단 제목·설명(메뉴 DB 또는 정적 폴백). */
export function getAdminPageHeading(
  pathname: string,
  sessionMenus: readonly RbacMenuItemResponse[] | null | undefined,
  fallbackIsSuperAdmin: boolean,
): { label: string; description: string } | null {
  if (pathname === '/admin/content/contents/pending') {
    return { label: '승인 대기 관리', description: '승인 대기 중인 콘텐츠를 검토합니다.' };
  }
  if (pathname === '/admin/content/contents/trash') {
    return { label: '콘텐츠 휴지통', description: '삭제한 콘텐츠를 복원하거나 영구 삭제합니다.' };
  }
  if (pathname.startsWith('/admin/assets')) {
    const assetHeading = findStaticHeading(pathname, STATIC_HEADINGS_FULL);
    if (assetHeading != null) {
      return assetHeading;
    }
  }
  if (sessionMenus != null && sessionMenus.length > 0) {
    const m = findMenuForPath(pathname, sessionMenus);
    if (m != null) {
      return { label: m.label, description: (m.description ?? '').trim() };
    }
  }
  const list = fallbackIsSuperAdmin ? STATIC_HEADINGS_FULL : STATIC_HEADINGS_STANDARD;
  const fallback = findStaticHeading(pathname, list);
  if (fallback == null) {
    return null;
  }
  // 메뉴 DB가 없으면 설명은 숨긴다(하드코딩 문구 노출 방지).
  return { label: fallback.label, description: '' };
}
