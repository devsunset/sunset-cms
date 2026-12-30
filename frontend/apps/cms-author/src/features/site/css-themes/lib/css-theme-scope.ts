/**
 * 테마 CSS를 미리보기 영역 안으로 격리한다.
 *
 * 오쏘링 미리보기는 관리자 화면과 같은 문서에 있으므로, 테마 CSS를
 * 그대로 <style>로 넣으면 :root 토큰과 body 규칙이 관리자 툴바까지
 * 바꾼다. 모든 선택자를 미리보기 래퍼 클래스 하위로 제한하고,
 * :root/html/body는 래퍼 자체로 바꿔 미리보기 안에서만 적용한다.
 */

export const CSS_THEME_PREVIEW_SCOPE_CLASS = 'sunset-preview-scope';

function scopeSelector(selector: string, scope: string): string {
  const trimmed = selector.trim();
  if (!trimmed) return trimmed;
  if (trimmed === ':root' || trimmed === 'html' || trimmed === 'body') {
    return scope;
  }
  if (trimmed.startsWith(':root ') || trimmed.startsWith(':root>')) {
    return scope + trimmed.slice(':root'.length);
  }
  if (trimmed.startsWith('html ') || trimmed.startsWith('body ')) {
    return `${scope} ${trimmed.slice(5)}`;
  }
  if (trimmed === '*') return `${scope} *`;
  return `${scope} ${trimmed}`;
}

function splitSelectors(prelude: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of prelude) {
    if (char === '(' || char === '[') depth += 1;
    if (char === ')' || char === ']') depth -= 1;
    if (char === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim()) parts.push(current);
  return parts;
}

/** CSS 규칙 목록을 스코프 하위로 다시 쓴다(@media/@supports 내부 포함). */
export function scopeCssThemeCss(
  cssText: string,
  scopeClass: string = CSS_THEME_PREVIEW_SCOPE_CLASS,
): string {
  const scope = `.${scopeClass}`;
  // @import 문장은 미리보기에서 제거한다(상대 @import가 관리자 문서로 새는 것 방지).
  // @keyframes 이름은 스코프 접두사를 붙여 관리자 애니메이션과 충돌하지 않게 한다.
  let prepared = cssText.replace(/@import\b[^;{]*;/gi, '');
  for (const match of prepared.matchAll(
    /@keyframes\s+([_a-zA-Z][_a-zA-Z0-9-]*)/g,
  )) {
    const name = match[1];
    prepared = prepared.replace(
      // eslint-disable-next-line security/detect-non-literal-regexp -- 이름은 식별자 패턴으로 검증됐다.
      new RegExp(`\\b${name}\\b`, 'g'),
      `${scopeClass}-${name}`,
    );
  }
  const withoutComments = prepared.replace(/\/\*[\s\S]*?\*\//g, '');
  let output = '';
  let index = 0;
  while (index < withoutComments.length) {
    const open = withoutComments.indexOf('{', index);
    if (open < 0) break;
    const rawPrelude = withoutComments.slice(index, open).trim();
    // 세미콜론 문장(@import 등) 뒤에 오는 규칙만 실제 prelude다.
    const prelude = rawPrelude.slice(rawPrelude.lastIndexOf(';') + 1).trim();
    // 짝 맞는 닫는 중괄호 찾기
    let depth = 1;
    let cursor = open + 1;
    while (cursor < withoutComments.length && depth > 0) {
      const char = withoutComments.charAt(cursor);
      if (char === '{') depth += 1;
      if (char === '}') depth -= 1;
      cursor += 1;
    }
    const body = withoutComments.slice(open + 1, cursor - 1);
    if (
      /^@(media|supports|layer|container|starting-style|scope|document)\b/.test(
        prelude,
      )
    ) {
      // 내부 규칙을 다시 스코프한다. @container·@starting-style·@scope
      // 내부의 body·:root 규칙이 관리자 화면으로 새면 안 된다.
      output += `${prelude} { ${scopeCssThemeCss(body, scopeClass)} }\n`;
    } else if (
      /^@(font-face|property|page|counter-style|font-feature-values|font-palette-values|view-transition|position-try)\b/.test(
        prelude,
      )
    ) {
      // 전역 등록 규칙(폰트·커스텀 프로퍼티·페이지·카운터 등)은 관리자
      // 화면 전체에 영향을 주므로 미리보기에서 제외한다.
    } else if (prelude.startsWith('@')) {
      // @keyframes(접두사 적용됨) 등은 선택자 스코프 대상이 아니다.
      output += `${prelude} { ${body} }\n`;
    } else if (prelude) {
      const scoped = splitSelectors(prelude)
        .map((selector) => scopeSelector(selector, scope))
        .join(', ');
      output += `${scoped} { ${body} }\n`;
    }
    index = cursor;
  }
  return output;
}

/**
 * 스코프 안에서 내부 토큰(--background 등)이 --sunset-*를 다시 참조하게
 * 한다. 루트에서 계산된 내부 토큰은 스코프의 --sunset-* 변경을 따라가지
 * 않으므로, 미리보기 래퍼에서 매핑을 다시 선언해야 실제로 바뀐다.
 */
export const CSS_THEME_SCOPE_BASE_CSS = `
.${CSS_THEME_PREVIEW_SCOPE_CLASS} {
  --background: var(--sunset-background);
  --foreground: var(--sunset-foreground);
  --card: var(--sunset-card);
  --card-foreground: var(--sunset-card-foreground);
  --popover: var(--sunset-popover);
  --popover-foreground: var(--sunset-popover-foreground);
  --primary: var(--sunset-primary);
  --primary-foreground: var(--sunset-primary-foreground);
  --secondary: var(--sunset-secondary);
  --secondary-foreground: var(--sunset-secondary-foreground);
  --muted: var(--sunset-muted);
  --muted-foreground: var(--sunset-muted-foreground);
  --accent: var(--sunset-accent);
  --accent-foreground: var(--sunset-accent-foreground);
  --destructive: var(--sunset-destructive);
  --destructive-foreground: var(--sunset-destructive-foreground);
  --border: var(--sunset-border);
  --input: var(--sunset-input);
  --ring: var(--sunset-ring);
  --radius: var(--sunset-radius);
  --article-link: var(--sunset-article-link);
  --article-accent: var(--sunset-article-accent);
  --article-ink: var(--sunset-article-ink);
  background: hsl(var(--sunset-background));
  color: hsl(var(--sunset-foreground));
  font-family: var(--sunset-font-sans);
}
`;
