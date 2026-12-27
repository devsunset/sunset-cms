import { DEFAULT_THEME_PREFIX_RULES, type ThemePrefixRule } from './default-rules';

export type ResolveThemeIdFromPathInput = Readonly<{
  pathname: string;
  /**
   * 퍼블리시 `.html` 접미사 등. `getPublicPathSuffix()`와 동일한 값.
   * 빈 문자열이면 접미사 제거 없음.
   */
  htmlSuffix?: string;
  /**
   * 미리보기·관리자 URL 등에서 **공개 경로만 남기기** 위해 제거할 prefix 목록.
   * 긴 prefix가 매번 우선 적용되며, `repeatStrip`이면 같은 규칙으로 반복 적용.
   * 예: `/admin/content/contents/preview/live`, `/admin/content/contents/preview`
   */
  stripPathPrefixes?: readonly string[];
  /**
   * true(기본): strip이 한 번 될 때마다 다시 가장 긴 prefix 매칭 시도.
   * 중첩된 `/admin/...` 래퍼를 여러 단계 제거할 때 사용.
   */
  repeatStrip?: boolean;
  /** 최대 strip 반복 횟수 (무한 루프 방지). */
  maxStripIterations?: number;
  /** prefix 매칭 규칙. 생략 시 {@link DEFAULT_THEME_PREFIX_RULES} */
  rules?: readonly ThemePrefixRule[];
}>;

function withLeadingSlash(pathname: string): string {
  if (pathname === '') {
    return '/';
  }
  if (pathname.startsWith('/')) {
    return pathname;
  }
  return `/${pathname}`;
}

/**
 * 브라우저 pathname에서 `.html` 등 공개 접미사를 제거한 내부 경로.
 */
export function normalizePathnameForTheme(pathname: string, htmlSuffix: string): string {
  if (htmlSuffix !== '' && pathname.endsWith(htmlSuffix) && pathname.length > htmlSuffix.length) {
    const without = pathname.slice(0, -htmlSuffix.length);
    return without === '' ? '/' : without;
  }
  if (pathname === '') {
    return '/';
  }
  return pathname;
}

/**
 * `prefixes` 중 path와 맞는 **가장 긴** prefix 한 번 제거.
 */
export function stripLongestMatchingPrefixOnce(
  pathname: string,
  prefixes: readonly string[],
): string {
  if (prefixes.length === 0) {
    return withLeadingSlash(pathname);
  }
  const path = withLeadingSlash(pathname);
  const sorted = [...prefixes]
    .filter((p) => p.trim().length > 0)
    .map((p) => withLeadingSlash(p.trim()))
    .sort((a, b) => b.length - a.length);
  for (const prefix of sorted) {
    if (path === prefix) {
      return '/';
    }
    if (path.startsWith(`${prefix}/`)) {
      return withLeadingSlash(path.slice(prefix.length));
    }
  }
  return path;
}

/**
 * `stripLongestMatchingPrefixOnce`를 반복해 더 이상 제거될 것이 없을 때까지 수행.
 */
export function stripPathPrefixesRepeatedly(
  pathname: string,
  prefixes: readonly string[],
  maxIterations: number,
): string {
  let path = withLeadingSlash(pathname);
  for (let i = 0; i < maxIterations; i += 1) {
    const next = stripLongestMatchingPrefixOnce(path, prefixes);
    if (next === path) {
      return path;
    }
    path = next;
  }
  return path;
}

function sortRulesByPrefixLength(rules: readonly ThemePrefixRule[]): readonly ThemePrefixRule[] {
  return [...rules].sort((a, b) => b.prefix.length - a.prefix.length);
}

/**
 * 정규화된 pathname(선행 `/`) 기준으로 테마 ID. 없으면 `undefined`.
 */
export function resolveThemeIdFromNormalizedPath(
  normalizedPathname: string,
  rules: readonly ThemePrefixRule[] = DEFAULT_THEME_PREFIX_RULES,
): string | undefined {
  const path = withLeadingSlash(normalizedPathname);

  if (path.startsWith('/_next') || path.startsWith('/api')) {
    return undefined;
  }

  const ordered = sortRulesByPrefixLength(rules);
  for (const rule of ordered) {
    const prefix = withLeadingSlash(rule.prefix);
    if (path === prefix || path.startsWith(`${prefix}/`)) {
      return rule.themeId;
    }
  }
  return undefined;
}

const DEFAULT_MAX_STRIP = 8;

/**
 * 환경 변수 등에 넣은 쉼표 구분 prefix 문자열을 배열로 파싱.
 * (예: `NEXT_PUBLIC_THEME_PATH_STRIP_PREFIXES=/admin/content/contents/preview/live,/admin/content/contents/preview`)
 */
export function parseCommaSeparatedPrefixes(raw: string | undefined): readonly string[] {
  if (raw == null || raw.trim() === '') {
    return [];
  }
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/**
 * 퍼블리시·오쏘 공통: pathname → 테마 ID.
 * - `.html` 제거 → (선택) 미리보기 등 prefix 제거 → 규칙 매칭
 */
export function resolveThemeIdFromPath(input: ResolveThemeIdFromPathInput): string | undefined {
  const htmlSuffix = input.htmlSuffix ?? '';
  const stripPrefixes = input.stripPathPrefixes ?? [];
  const repeatStrip = input.repeatStrip ?? true;
  const maxIterations = input.maxStripIterations ?? DEFAULT_MAX_STRIP;
  const rules = input.rules ?? DEFAULT_THEME_PREFIX_RULES;

  let path = normalizePathnameForTheme(input.pathname, htmlSuffix);
  if (stripPrefixes.length > 0) {
    path = repeatStrip
      ? stripPathPrefixesRepeatedly(path, stripPrefixes, maxIterations)
      : stripLongestMatchingPrefixOnce(path, stripPrefixes);
  }
  return resolveThemeIdFromNormalizedPath(path, rules);
}
