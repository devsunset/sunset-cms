import type {
  CssThemeItem,
  CssThemeMenuTarget,
  CssThemePreviewPost,
  CssThemeScope,
} from '@/features/site/css-themes/types';

import { withPublicPathSuffix } from '@sunset/cms-pages';

/**
 * CSS 테마 실제 사이트 미리보기(팝업 iframe) 공용 로직.
 *
 * 저장된 테마의 contentHash(64hex)를 공개 사이트에
 * `?sunsetThemePreview=<해시>`로 넘기면, 공개 사이트가 그 테마를
 * 강제 적용한 채 메인→메뉴→게시물을 탐색할 수 있다. 해시가 없는
 * 테마(미등록 샘플·저장 전 편집)는 실제 사이트 미리보기를 열 수 없다.
 */
export const CSS_THEME_PREVIEW_PARAM = 'sunsetThemePreview';

const HASH_PATTERN = /^[0-9a-f]{64}$/;

export function isCssThemeHash(value: unknown): value is string {
  return typeof value === 'string' && HASH_PATTERN.test(value);
}

/** 백엔드 contentHash 또는 cssUrl에서 해시만 뽑는다. 형식이 틀리면 null. */
export function extractCssThemeHash(
  value: string | null | undefined,
): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  if (isCssThemeHash(trimmed)) return trimmed;
  const match = /\/api\/publish\/css-theme\/([0-9a-f]{64})\.css$/.exec(trimmed);
  return match ? match[1] : null;
}

/**
 * 공개 사이트 origin을 정한다.
 * 1) NEXT_PUBLIC_PUBLISH_SITE_URL(유효한 http/https URL이면 origin만 사용)
 * 2) 현재 주소에서 유도: 관리 화면 포트 3001이면 공개 포트 3000으로 교체,
 *    그 외 포트는 그대로 둔다(프록시 뒤 단일 origin 구성).
 */
export function resolvePublishOrigin(
  envUrl: string | null | undefined,
  currentHref: string,
): string {
  const raw = envUrl?.trim() ?? '';
  if (raw.length > 0) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // 잘못된 환경값은 무시하고 현재 주소에서 유도한다.
    }
  }
  const current = new URL(currentHref);
  if (current.port === '3001') current.port = '3000';
  return current.origin;
}

/** 내부 경로만 허용한다(외부 URL·프로토콜 상대 경로 차단). */
export function normalizePreviewPath(path: string): string {
  const trimmed = path.trim();
  if (
    trimmed.length === 0 ||
    trimmed.startsWith('//') ||
    /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
  ) {
    return '/';
  }
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export function buildLivePreviewUrl(
  origin: string,
  path: string,
  hash: string,
): string {
  const url = new URL(normalizePreviewPath(path), `${origin}/`);
  url.searchParams.set(CSS_THEME_PREVIEW_PARAM, hash);
  return url.toString();
}

export type CssThemeQuickNavItem = Readonly<{
  kind: 'MAIN' | 'MENU' | 'POST';
  label: string;
  path: string;
}>;

/**
 * 팝업 상단 빠른 이동: 메인 + 주요 메뉴(얕은 경로 우선, 최대 4개) +
 * 게시물 예시 1건. 메뉴·게시물 조회에 실패하면 기본 경로(메인·전체
 * 게시물)로 채운다.
 */
export function buildQuickNavItems(input: {
  menus: readonly CssThemeMenuTarget[];
  post: CssThemePreviewPost | null;
}): readonly CssThemeQuickNavItem[] {
  const items: CssThemeQuickNavItem[] = [
    { kind: 'MAIN', label: '메인', path: '/' },
  ];
  const seen = new Set<string>(['/']);
  const menus = [...input.menus]
    .filter((menu) => menu.path.trim().length > 0 && menu.path.trim() !== '/')
    .sort((a, b) => {
      const depth = (path: string) => path.split('/').filter(Boolean).length;
      return depth(a.path) - depth(b.path) || a.id - b.id;
    });
  for (const menu of menus) {
    if (items.length >= 5) break;
    const path = withPublicPathSuffix(normalizePreviewPath(menu.path));
    if (seen.has(path)) continue;
    seen.add(path);
    items.push({ kind: 'MENU', label: menu.name, path });
  }
  if (input.post == null) {
    items.push({
      kind: 'POST',
      label: '전체 게시물',
      path: withPublicPathSuffix('/contents'),
    });
  } else {
    items.push({
      kind: 'POST',
      label: `게시물 · ${input.post.title}`,
      path: normalizePreviewPath(input.post.path),
    });
  }
  return items;
}

/** 갤러리 정렬: 적용 중 테마가 먼저, 그다음 선택한 정렬 기준. */
export function compareGalleryItems(
  a: Readonly<{ applied: boolean; name: string; updatedAt: string }>,
  b: Readonly<{ applied: boolean; name: string; updatedAt: string }>,
  sort: 'RECENT' | 'NAME',
): number {
  if (a.applied !== b.applied) return a.applied ? -1 : 1;
  return sort === 'NAME'
    ? a.name.localeCompare(b.name, 'ko')
    : b.updatedAt.localeCompare(a.updatedAt);
}

export type CssThemeScopeStatusEntry = Readonly<{
  theme: CssThemeItem;
  targetId: number | null;
  targetLabel: string | null;
  targetKey: string | null;
  appliedAt: string | null;
}>;

export type CssThemeScopeStatus = Readonly<{
  scope: CssThemeScope;
  /** 이 범위에 직접 적용된 테마들(메뉴·게시물은 대상별 여러 건 가능). */
  entries: readonly CssThemeScopeStatusEntry[];
  /** 직접 적용이 없을 때 전체 범위 테마를 상속받는 경우 그 테마. */
  inheritedTheme: CssThemeItem | null;
}>;

/**
 * 범위별 현재 적용 현황. 직접 적용이 없는 메인·메뉴·게시물은 전체
 * 범위 테마를 상속받고, 전체도 없으면 기본 디자인이다.
 */
export function buildCssThemeScopeStatus(
  themes: readonly CssThemeItem[],
): readonly CssThemeScopeStatus[] {
  const scopes: readonly CssThemeScope[] = ['ALL', 'MAIN', 'MENU', 'POST'];
  const byScope = new Map<CssThemeScope, CssThemeScopeStatusEntry[]>(
    scopes.map((scope) => [scope, []]),
  );
  for (const theme of themes) {
    for (const application of theme.applications) {
      byScope.get(application.scope)?.push({
        theme,
        targetId: application.targetId ?? null,
        targetLabel: application.targetLabel ?? null,
        targetKey: application.targetKey ?? null,
        appliedAt: application.appliedAt ?? null,
      });
    }
  }
  const allTheme = byScope.get('ALL')?.[0]?.theme ?? null;
  return scopes.map((scope) => {
    const entries = byScope.get(scope) ?? [];
    return {
      scope,
      entries,
      inheritedTheme: scope !== 'ALL' && entries.length === 0 ? allTheme : null,
    };
  });
}
