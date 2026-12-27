export type ThemePrefixRule = Readonly<{
  prefix: string;
  themeId: string;
}>;

/**
 * 서브카테고리 prefix → 테마 ID (`data-theme` 값 = themeId, URL 슬러그와 동일).
 * 긴 prefix 우선 매칭을 위해 길이 역순 정렬.
 */
export const DEFAULT_THEME_PREFIX_RULES: readonly ThemePrefixRule[] = [
  { prefix: '/menu1', themeId: 'menu1' },
  { prefix: '/menu2', themeId: 'menu2' },
  { prefix: '/menu3', themeId: 'menu3' },
  { prefix: '/menu4', themeId: 'menu4' },
  { prefix: '/menu5', themeId: 'menu5' },
].sort((a, b) => b.prefix.length - a.prefix.length);
