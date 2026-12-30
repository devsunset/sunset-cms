import { describe, expect, it } from 'vitest';

import {
  buildCssThemeGuideMarkdown,
  buildSelectorKeyTemplate,
  CSS_BLOCK_SELECTOR_KEYS,
  CSS_REGION_SELECTOR_KEYS,
  CSS_SCREEN_SELECTOR_KEYS,
  findUnknownSelectors,
} from '@/features/site/css-themes/lib/css-theme-guide';
import {
  buildKeyListTemplate,
  CSS_THEME_KEYS,
  cssColorValue,
  findUnknownKeys,
  parseCssVariables,
  resolvePreviewVariables,
} from '@/features/site/css-themes/lib/css-theme-keys';
import { buildCssThemePreviewHtml } from '@/features/site/css-themes/lib/css-theme-preview-html';
import {
  CSS_THEME_PREVIEW_SCOPE_CLASS,
  scopeCssThemeCss,
} from '@/features/site/css-themes/lib/css-theme-scope';
import {
  SAMPLE_CSS_THEME_NAMES,
  SAMPLE_CSS_THEMES,
} from '@/features/site/css-themes/lib/sample-themes';

describe('CSS 테마 키 파싱', () => {
  it('변수 선언을 읽고 마지막 값이 이긴다', () => {
    const vars = parseCssVariables(
      ':root { --sunset-primary: 0 0% 0%; --sunset-primary: 221 83% 45%; /* --sunset-border: 1 1% 1%; */ }',
    );
    expect(vars.get('--sunset-primary')).toBe('221 83% 45%');
    expect(vars.has('--sunset-border')).toBe(false);
  });

  it('알 수 없는 변수 키를 찾는다', () => {
    expect(
      findUnknownKeys(':root { --sunset-primary: 0 0% 0%; --unknown-key: 1; }'),
    ).toEqual(['--unknown-key']);
  });

  it('미리보기 변수는 기본값 위에 허용 키만 덮는다', () => {
    const resolved = resolvePreviewVariables(
      ':root { --sunset-primary: 221 83% 45%; --nope: 1; }',
    );
    expect(resolved['--sunset-primary']).toBe('221 83% 45%');
    // 테마 미적용 기본값은 기존 공개 화면 값과 같아야 한다(회귀 방지).
    expect(resolved['--sunset-background']).toBe('0 0% 100%');
    expect(resolved['--sunset-foreground']).toBe('222 38% 13%');
    expect(resolved['--sunset-content-width']).toBe('1240px');
    expect(resolved['--sunset-article-width']).toBe('960px');
    expect(resolved['--nope']).toBeUndefined();
  });

  it('HSL 삼중값을 색 표기로 바꾼다', () => {
    expect(cssColorValue('32 92% 50%')).toBe('hsl(32 92% 50%)');
    expect(cssColorValue('#fff')).toBe('#fff');
  });

  it('키 목록 템플릿에 모든 허용 키가 들어간다', () => {
    const template = buildKeyListTemplate();
    for (const def of CSS_THEME_KEYS) expect(template).toContain(`${def.key}:`);
  });
});

describe('샘플 테마 5종', () => {
  it('5종이며 이름 순서와 허용 키가 계약과 같다', () => {
    expect(SAMPLE_CSS_THEMES).toHaveLength(5);
    expect(SAMPLE_CSS_THEMES.map((sample) => sample.name)).toEqual([
      '기본',
      '딥 네이비 기업형',
      '웜 페이퍼 매거진형',
      '모노크롬 미니멀형',
      '하이 콘트라스트 접근성형',
    ]);
    expect(SAMPLE_CSS_THEME_NAMES).toEqual(
      SAMPLE_CSS_THEMES.map((sample) => sample.name),
    );
    for (const sample of SAMPLE_CSS_THEMES) {
      expect(findUnknownKeys(sample.cssText)).toEqual([]);
      expect(parseCssVariables(sample.cssText).size).toBeGreaterThan(10);
      expect(findUnknownSelectors(sample.cssText)).toEqual([]);
    }
  });
});

describe('컴포넌트별 CSS 키와 가이드', () => {
  it('블록 17종·영역·화면 키가 명시돼 있다', () => {
    expect(CSS_BLOCK_SELECTOR_KEYS).toHaveLength(17);
    expect(
      CSS_BLOCK_SELECTOR_KEYS.every((def) =>
        def.selector.startsWith('.sunset-block-'),
      ),
    ).toBe(true);
    expect(
      CSS_REGION_SELECTOR_KEYS.every((def) =>
        def.selector.startsWith('.sunset-region-'),
      ),
    ).toBe(true);
    expect(
      CSS_SCREEN_SELECTOR_KEYS.every((def) =>
        def.selector.startsWith('.sunset-screen-'),
      ),
    ).toBe(true);
  });

  it('알 수 없는 sunset-* 선택자를 찾는다', () => {
    expect(
      findUnknownSelectors(
        '.sunset-block-card { color: red; } .sunset-block-nope { color: blue; }',
      ),
    ).toEqual(['.sunset-block-nope']);
  });

  it('선택자 템플릿과 가이드 마크다운에 모든 키가 들어간다', () => {
    const template = buildSelectorKeyTemplate();
    const guide = buildCssThemeGuideMarkdown(CSS_THEME_KEYS);
    for (const def of [
      ...CSS_BLOCK_SELECTOR_KEYS,
      ...CSS_REGION_SELECTOR_KEYS,
      ...CSS_SCREEN_SELECTOR_KEYS,
    ]) {
      expect(template).toContain(def.selector);
      expect(guide).toContain(def.selector);
    }
    expect(guide).toContain('--sunset-amber');
    expect(guide).toContain('작성 규칙');
  });
});

describe('미리보기 격리와 회귀', () => {
  it('테마 CSS를 미리보기 스코프 하위로만 제한한다', () => {
    const scoped = scopeCssThemeCss(
      ':root { --sunset-background: 0 0% 0%; } body { color: red; } .sunset-block-card { padding: 1rem; } @media (max-width: 640px) { .sunset-region-gnb { display: none; } }',
    ).replace(/\s+/g, ' ');
    expect(scoped).toContain(
      `.${CSS_THEME_PREVIEW_SCOPE_CLASS} { --sunset-background: 0 0% 0%; }`,
    );
    expect(scoped).toContain(
      `.${CSS_THEME_PREVIEW_SCOPE_CLASS} { color: red; }`,
    );
    expect(scoped).toContain(
      `.${CSS_THEME_PREVIEW_SCOPE_CLASS} .sunset-block-card { padding: 1rem; }`,
    );
    expect(scoped).toContain(
      `.${CSS_THEME_PREVIEW_SCOPE_CLASS} .sunset-region-gnb { display: none; }`,
    );
    // 관리자 화면 전체에 새는 전역 선택자가 남으면 안 된다.
    expect(scoped).not.toMatch(/(^|\n):root\s*\{/);
    expect(scoped).not.toMatch(/(^|\n)body\s*\{/);
  });

  it('@import·@font-face·@keyframes가 관리자 화면으로 새지 않는다', () => {
    const scoped = scopeCssThemeCss(
      '@import "/css/base.css"; :root { --sunset-background: 0 0% 0%; } ' +
        '@font-face { font-family: X; src: url(x.woff2); } ' +
        '@keyframes fade { from { opacity: 0; } } .a { animation: fade 1s; }',
    );
    expect(scoped).not.toContain('@import');
    expect(scoped).not.toContain('@font-face');
    expect(scoped).toContain(
      `@keyframes ${CSS_THEME_PREVIEW_SCOPE_CLASS}-fade`,
    );
    expect(scoped).toContain(
      `animation: ${CSS_THEME_PREVIEW_SCOPE_CLASS}-fade 1s`,
    );
    expect(scoped).not.toMatch(/(^|\n):root\s*\{/);
  });

  it('키 이름 대소문자가 다르면 알 수 없는 키로 경고한다', () => {
    expect(findUnknownKeys(':root { --Sunset-Amber: 32 92% 50%; }')).toEqual([
      '--Sunset-Amber',
    ]);
    expect(findUnknownSelectors('.Sunset-Block-Card { color: red; }')).toEqual([
      '.Sunset-Block-Card',
    ]);
  });

  it('미리보기 HTML은 실제 영역·블록 키와 테마 CSS를 그대로 쓴다', () => {
    const html = buildCssThemePreviewHtml(SAMPLE_CSS_THEMES[1].cssText);
    expect(html).toContain('sunset-region-header');
    expect(html).toContain('sunset-block-card');
    expect(html).toContain('data-sunset-block="CARD"');
    expect(html).toContain('--sunset-ink: 222 55% 10%');
  });

  it('기본 샘플 토큰은 미적용 기본값과 같아 기존 화면을 유지한다', () => {
    const defaults = resolvePreviewVariables('');
    const basic = parseCssVariables(SAMPLE_CSS_THEMES[0].cssText);
    for (const [key, value] of basic) {
      // eslint-disable-next-line security/detect-object-injection -- 키는 샘플 CSS에서 읽은 값이다.
      expect(defaults[key]).toBe(value);
    }
  });
});
