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
import {
  buildCssThemePreviewHtml,
  sanitizeCssThemeHoverKeys,
} from '@/features/site/css-themes/lib/css-theme-preview-html';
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

describe('샘플 테마 7종', () => {
  it('7종이며 이름 순서와 허용 키가 계약과 같다', () => {
    expect(SAMPLE_CSS_THEMES).toHaveLength(7);
    expect(SAMPLE_CSS_THEMES.map((sample) => sample.name)).toEqual([
      '기본',
      '딥 네이비 기업형',
      '웜 페이퍼 매거진형',
      '모노크롬 미니멀형',
      '하이 콘트라스트 접근성형',
      '프리미엄 금융 포털형',
      '디지털 뱅킹형',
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
  it('블록 21종·영역·화면 키가 명시돼 있다', () => {
    expect(CSS_BLOCK_SELECTOR_KEYS).toHaveLength(21);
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

  it('@container·@starting-style 내부와 전역 등록 규칙이 새지 않는다', () => {
    const scoped = scopeCssThemeCss(
      '@container (min-width: 400px) { body { color: red; } :root { --sunset-background: 0 0% 0%; } .a { color: blue; } } ' +
        '@starting-style { .a { opacity: 0; } } ' +
        '@property --sunset-background { syntax: "<color>"; inherits: false; initial-value: red; } ' +
        '@page { margin: 0; }',
    ).replace(/\s+/g, ' ');
    expect(scoped).toContain(
      `.${CSS_THEME_PREVIEW_SCOPE_CLASS} .a { color: blue; }`,
    );
    expect(scoped).toContain(
      `.${CSS_THEME_PREVIEW_SCOPE_CLASS} .a { opacity: 0; }`,
    );
    expect(scoped).not.toMatch(/(^|\s)body\s*\{/);
    expect(scoped).not.toContain(':root');
    expect(scoped).not.toContain('@property');
    expect(scoped).not.toContain('@page');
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

  it('미리보기 DOM이 실제 공개 화면 중첩(헤더/main/푸터·셸·블록 루트+안쪽)과 같다', () => {
    const doc = new DOMParser().parseFromString(
      buildCssThemePreviewHtml(''),
      'text/html',
    );
    const q = (selector: string) => doc.querySelector(selector);
    // 헤더는 main 밖, 푸터는 main의 형제다(실제 layout 구조).
    expect(q('.sunset-region-header .sunset-region-gnb')).not.toBeNull();
    expect(q('.sunset-region-header .sunset-region-lnb')).not.toBeNull();
    expect(q('.sunset-region-main .sunset-region-header')).toBeNull();
    expect(q('.sunset-region-main .sunset-region-footer')).toBeNull();
    expect(q('main.sunset-region-main')?.parentElement).toBe(
      q('footer.sunset-region-footer')?.parentElement,
    );
    // 셸 안쪽에 화면 루트가 들어간다.
    expect(
      q(
        '.sunset-region-main > .shell > .sunset-screen-home .sunset-region-hero',
      ),
    ).not.toBeNull();
    expect(
      q('.sunset-region-main > .shell > .sunset-region-banner'),
    ).not.toBeNull();
    expect(
      q(
        '.sunset-region-main > .shell > article.sunset-screen-article.sunset-region-article',
      ),
    ).not.toBeNull();
    // 404·500은 별도 화면이라 정상 공개 화면 미리보기에 섞지 않는다.
    expect(q('.sunset-screen-not-found')).toBeNull();
    expect(q('.sunset-screen-error')).toBeNull();
    expect(doc.body.textContent).not.toContain('페이지를 찾을 수 없습니다');
    // 블록 키는 래퍼가 아니라 실제 루트 요소에 붙고 안쪽 구조가 있다.
    expect(q('article.sunset-block-card > h3')).not.toBeNull();
    expect(q('section.sunset-block-cta > h3')).not.toBeNull();
    expect(q('figure.sunset-block-table > div > table')).not.toBeNull();
    expect(q('div.sunset-block-accordion > details > summary')).not.toBeNull();
    expect(q('figure.sunset-block-quote > blockquote')).not.toBeNull();
    expect(q('h2.sunset-block-heading')).not.toBeNull();
    // 계약의 모든 영역 키가 미리보기에 있다.
    for (const def of CSS_REGION_SELECTOR_KEYS) {
      expect(q(def.selector), def.selector).not.toBeNull();
    }
    // 편집 중 CSS 교체용 style 자리와 메시지 타입이 있다.
    expect(doc.getElementById('sunset-theme-css')).not.toBeNull();
    expect(buildCssThemePreviewHtml('')).toContain('sunset-css-theme-set-css');
  });

  it('호버 키는 패턴·개수 상한으로 걸러진다', () => {
    expect(
      sanitizeCssThemeHoverKeys('.sunset-block-card --sunset-amber'),
    ).toEqual(['.sunset-block-card', '--sunset-amber']);
    expect(sanitizeCssThemeHoverKeys('<script>alert(1)</script>')).toEqual([]);
    expect(sanitizeCssThemeHoverKeys('.sunset-block-card .evil')).toEqual([
      '.sunset-block-card',
    ]);
    expect(sanitizeCssThemeHoverKeys(123)).toEqual([]);
    expect(
      sanitizeCssThemeHoverKeys(
        Array.from({ length: 20 }, (_, i) => `--sunset-k${i}`).join(' '),
      ),
    ).toHaveLength(8);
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
