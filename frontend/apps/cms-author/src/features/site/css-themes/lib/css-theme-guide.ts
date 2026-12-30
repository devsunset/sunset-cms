import type { CssThemeKeyDef } from '@/features/site/css-themes/types';

import {
  CSS_THEME_BLOCK_SELECTORS,
  CSS_THEME_REGION_SELECTORS,
  CSS_THEME_SCREEN_SELECTORS,
} from '@sunset/cms-theme/css-theme-keys';

/**
 * CSS 테마 작성 가이드와 컴포넌트별 키(선택자) 목록.
 *
 * 테마 CSS는 두 층으로 쓴다.
 * 1) 토큰: `:root { --sunset-amber: 32 92% 50%; }` 같은 CSS 변수(허용 키 목록)
 * 2) 컴포넌트 선택자: `.sunset-block-card { ... }`처럼 블록·영역·화면 단위 클래스
 *
 * 아래 선택자 키는 공개 사이트가 각 컴포넌트 루트에 붙이는 클래스 이름이다.
 * 목록에 없는 `sunset-*` 클래스는 알 수 없는 키로 경고한다.
 */
export type CssSelectorKeyDef = Readonly<{
  /** `.sunset-block-card` 형태의 클래스 선택자. */
  selector: string;
  label: string;
  description: string;
}>;

/** 콘텐츠 블록 17종(cms-blocks 레지스트리 기준). 계약 파일이 단일 기준이다. */
export const CSS_BLOCK_SELECTOR_KEYS: readonly CssSelectorKeyDef[] =
  CSS_THEME_BLOCK_SELECTORS;

/** 공개 사이트 영역(레이아웃 구역). */
export const CSS_REGION_SELECTOR_KEYS: readonly CssSelectorKeyDef[] =
  CSS_THEME_REGION_SELECTORS;

/** 공개 사이트 화면(페이지 종류). */
export const CSS_SCREEN_SELECTOR_KEYS: readonly CssSelectorKeyDef[] =
  CSS_THEME_SCREEN_SELECTORS;

export const CSS_SELECTOR_KEY_GROUPS: ReadonlyArray<
  Readonly<{ title: string; hint: string; keys: readonly CssSelectorKeyDef[] }>
> = [
  {
    title: '블록 키 (sunset-block-*)',
    hint: '게시물 블록 17종 각각의 루트 클래스입니다.',
    keys: CSS_BLOCK_SELECTOR_KEYS,
  },
  {
    title: '영역 키 (sunset-region-*)',
    hint: '헤더·푸터처럼 화면을 나누는 레이아웃 구역 클래스입니다.',
    keys: CSS_REGION_SELECTOR_KEYS,
  },
  {
    title: '화면 키 (sunset-screen-*)',
    hint: '홈·목록·게시물처럼 페이지 종류별 루트 클래스입니다. 하위 선택자와 조합해 화면별로 다르게 꾸밀 수 있습니다.',
    keys: CSS_SCREEN_SELECTOR_KEYS,
  },
];

const KNOWN_SELECTOR_SET: ReadonlySet<string> = new Set(
  CSS_SELECTOR_KEY_GROUPS.flatMap((group) =>
    group.keys.map((def) => def.selector.slice(1)),
  ),
);

const CLASS_SELECTOR_PATTERN = /\.(-?[_a-zA-Z][_a-zA-Z0-9-]*)/g;

/** 테마 CSS에서 쓴 `sunset-*` 클래스 중 목록에 없는 것(알 수 없는 키 경고 대상). */
export function findUnknownSelectors(cssText: string): readonly string[] {
  const withoutComments = cssText.replace(/\/\*[\s\S]*?\*\//g, '');
  const unknown = new Set<string>();
  for (const match of withoutComments.matchAll(CLASS_SELECTOR_PATTERN)) {
    const className = match[1];
    if (
      className.toLowerCase().startsWith('sunset-') &&
      !KNOWN_SELECTOR_SET.has(className)
    ) {
      unknown.add(`.${className}`);
    }
  }
  return [...unknown];
}

/** 선택자 키 전체를 복사해 쓸 수 있는 CSS 뼈대로 만든다. */
export function buildSelectorKeyTemplate(): string {
  const lines: string[] = [
    '/* SUNSET CMS 컴포넌트별 CSS 키 — 필요한 선택자만 골라 쓰세요 */',
  ];
  for (const group of CSS_SELECTOR_KEY_GROUPS) {
    lines.push('', `/* ${group.title} */`);
    for (const def of group.keys) {
      lines.push(`${def.selector} { /* ${def.label} — ${def.description} */ }`);
    }
  }
  lines.push('');
  return lines.join('\n');
}

export const CSS_THEME_GUIDE_RULES: readonly string[] = [
  '테마 파일은 .css 파일 하나이며, :root 변수 선언과 sunset-* 클래스 선택자만 사용합니다.',
  '색상 토큰 값은 #hex가 아니라 HSL 삼중값(예: 32 92% 50%)으로 씁니다. 화면 코드는 hsl(var(--sunset-amber)) 형태로 읽습니다.',
  '--sunset-radius·--sunset-content-width·--sunset-article-width는 길이 값, --sunset-font-*는 폰트 목록 값입니다.',
  '바꾸지 않은 키는 기본값이 그대로 적용되므로, 바꾸고 싶은 키만 선언하면 됩니다.',
  '블록·영역·화면 선택자 안에서는 토큰 변수를 참조하세요. 예: .sunset-block-card { border-color: hsl(var(--sunset-border)); }',
  '화면별로 다르게 꾸미려면 화면 키와 조합합니다. 예: .sunset-screen-home .sunset-block-card { ... }',
  '외부 @import와 스크립트 URL(javascript: 등)은 저장 시 차단됩니다. 그 밖의 CSS는 공개 화면에 그대로 적용되므로 미리보기로 확인하세요.',
  '알 수 없는 키(목록에 없는 변수·sunset-* 클래스)는 공개 화면 요소와 맞지 않을 수 있으니 저장 전 경고를 확인하세요. 변수·클래스 이름은 대소문자를 구분합니다.',
  '적용 범위는 전체 → 메뉴 → 게시물 순으로 좁은 범위가 우선합니다. 메인 범위는 홈 화면에만 적용됩니다.',
];

export const CSS_THEME_GUIDE_EXAMPLE = `/* 예시: 토큰 + 블록/영역/화면 선택자 조합 */
:root {
  --sunset-amber: 221 83% 53%;   /* 브랜드 강조색 */
  --sunset-primary: 221 83% 45%; /* 주요 버튼 */
  --sunset-radius: 0.75rem;      /* 모서리 반경 */
}

.sunset-region-header {
  background: hsl(var(--sunset-ink));
}

.sunset-block-card {
  border: 1px solid hsl(var(--sunset-border));
  border-radius: var(--sunset-radius);
}

.sunset-screen-home .sunset-block-cta {
  background: hsl(var(--sunset-paper));
}
`;

/** 가이드 전체를 내려받기용 마크다운으로 만든다. */
export function buildCssThemeGuideMarkdown(
  keyDefs: readonly CssThemeKeyDef[],
): string {
  const lines: string[] = [
    '# SUNSET CMS CSS 테마 작성 가이드',
    '',
    '## 작성 규칙',
    '',
    ...CSS_THEME_GUIDE_RULES.map((rule) => `- ${rule}`),
    '',
    '## 예시',
    '',
    '```css',
    CSS_THEME_GUIDE_EXAMPLE.trimEnd(),
    '```',
    '',
    '## 토큰 키 (--sunset-* 전체 허용 변수)',
    '',
  ];
  let currentGroup = '';
  for (const def of keyDefs) {
    if (def.group !== currentGroup) {
      currentGroup = def.group;
      lines.push(
        `### ${currentGroup}`,
        '',
        '| 키 | 이름 | 기본값 | 설명 |',
        '| --- | --- | --- | --- |',
      );
    }
    lines.push(
      `| \`${def.key}\` | ${def.label} | \`${def.defaultValue}\` | ${def.description} |`,
    );
  }
  for (const group of CSS_SELECTOR_KEY_GROUPS) {
    lines.push(
      '',
      `## ${group.title}`,
      '',
      group.hint,
      '',
      '| 선택자 | 이름 | 설명 |',
      '| --- | --- | --- |',
    );
    for (const def of group.keys) {
      lines.push(`| \`${def.selector}\` | ${def.label} | ${def.description} |`);
    }
  }
  lines.push('');
  return lines.join('\n');
}
