import type { CssThemeKeyDef } from '@/features/site/css-themes/types';

import { CSS_THEME_TOKEN_DEFS } from '@sunset/cms-theme/css-theme-keys';

/**
 * 공개 화면 CSS 테마 허용 토큰 키.
 * 단일 기준은 @sunset/cms-theme/css-theme-keys이며, 공개 화면의 내부
 * 토큰(--background 등)이 --sunset-*를 참조하므로 이 키만 바꿔도
 * 전체가 바뀐다. 블록·영역·화면 선택자 키는 css-theme-guide가 같은
 * 계약에서 가져온다.
 */
export const CSS_THEME_KEYS: readonly CssThemeKeyDef[] = CSS_THEME_TOKEN_DEFS;

export const CSS_THEME_KEY_SET: ReadonlySet<string> = new Set(
  CSS_THEME_KEYS.map((def) => def.key),
);

const DECLARATION_PATTERN = /(--[a-zA-Z][a-zA-Z0-9-]*)\s*:\s*([^;{}]+);?/g;

/** 테마 CSS에서 변수 선언을 읽는다. 같은 키가 여러 번 나오면 마지막 값이 이긴다(CSS 규칙). */
export function parseCssVariables(
  cssText: string,
): ReadonlyMap<string, string> {
  const vars = new Map<string, string>();
  const withoutComments = cssText.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const match of withoutComments.matchAll(DECLARATION_PATTERN)) {
    const key = match[1].toLowerCase();
    const value = match[2].trim();
    if (value.length > 0) vars.set(key, value);
  }
  return vars;
}

/** 허용 목록에 없는 키(선언 순서 유지). 적용해도 공개 화면에 반영되지 않는다. */
export function findUnknownKeys(
  cssText: string,
  knownKeys: ReadonlySet<string> = CSS_THEME_KEY_SET,
): readonly string[] {
  return [...parseCssVariables(cssText).keys()].filter(
    (key) => !knownKeys.has(key),
  );
}

/** 미리보기에 쓸 변수 맵: 기본값 위에 테마의 허용 키만 덮는다. */
export function resolvePreviewVariables(
  cssText: string,
  keyDefs: readonly CssThemeKeyDef[] = CSS_THEME_KEYS,
): Readonly<Record<string, string>> {
  const known = new Set(keyDefs.map((def) => def.key));
  const resolved: Record<string, string> = {};
  for (const def of keyDefs) {
    resolved[def.key] = def.defaultValue;
  }
  for (const [key, value] of parseCssVariables(cssText)) {
    if (known.has(key)) {
      // eslint-disable-next-line security/detect-object-injection -- 허용 목록에 있는 키만 덮는다.
      resolved[key] = value;
    }
  }
  return resolved;
}

/** HSL 삼중값(`240 6% 10%`)을 CSS 색으로. 이미 색 표기면 그대로 돌려준다. */
export function cssColorValue(rawValue: string): string {
  const value = rawValue.trim();
  if (/^-?[\d.]+\s+[\d.]+%\s+[\d.]+%$/.test(value)) return `hsl(${value})`;
  return value;
}

/** 키 목록 전체를 복사해 쓸 수 있는 CSS 템플릿 문자열로 만든다. */
export function buildKeyListTemplate(
  keyDefs: readonly CssThemeKeyDef[] = CSS_THEME_KEYS,
): string {
  const lines: string[] = [
    '/* SUNSET CMS CSS 테마 — 허용 토큰 키 목록 (색은 HSL 삼중값) */',
    ':root {',
  ];
  let currentGroup = '';
  for (const def of keyDefs) {
    if (def.group !== currentGroup) {
      currentGroup = def.group;
      lines.push(`  /* ${currentGroup} */`);
    }
    lines.push(
      `  ${def.key}: ${def.defaultValue}; /* ${def.label} — ${def.description} */`,
    );
  }
  lines.push('}', '');
  return lines.join('\n');
}
