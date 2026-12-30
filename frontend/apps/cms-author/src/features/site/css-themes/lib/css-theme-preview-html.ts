/**
 * CSS 테마 미리보기용 공개 화면 축소 모형 HTML.
 *
 * 실제 공개 화면과 같은 영역·화면·블록 키(sunset-region-*, sunset-screen-*,
 * sunset-block-*)와 토큰(--sunset-*)을 쓰고, 테마 CSS를 그대로 <style>로
 * 적용한다. 토큰만 흉내 내던 기존 미리보기와 달리 선택자 규칙(레이아웃·
 * 타이포)까지 실제 모습으로 보인다.
 */

import { CSS_THEME_TOKEN_DEFS } from '@sunset/cms-theme/css-theme-keys';

/** 테마 미적용 시 공개 화면 기본값(계약 기본값). */
const DEFAULT_TOKENS_CSS = `:root {\n${CSS_THEME_TOKEN_DEFS.map(
  (def) => `  ${def.key}: ${def.defaultValue};`,
).join('\n')}\n}`;

const BASE_CSS = `
* { box-sizing: border-box; }
body { margin: 0; font-family: var(--sunset-font-sans); background: hsl(var(--sunset-background)); color: hsl(var(--sunset-foreground)); }
a { color: hsl(var(--sunset-article-link)); }
.sunset-region-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 20px; background: hsl(var(--sunset-card)); border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-region-header .brand { font-weight: 800; font-size: 18px; display: flex; gap: 8px; align-items: center; }
.sunset-region-header .brand i { width: 14px; height: 14px; border-radius: 50%; background: hsl(var(--sunset-amber)); display: inline-block; }
.sunset-region-gnb { display: flex; gap: 18px; font-size: 14px; font-weight: 600; }
.sunset-region-gnb a { color: inherit; text-decoration: none; padding: 6px 2px; }
.sunset-region-hero { padding: 36px 20px 28px; background: hsl(var(--sunset-paper)); }
.sunset-region-hero .eyebrow { color: hsl(var(--sunset-article-accent)); font-size: 12px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; margin: 0 0 10px; }
.sunset-region-hero h1 { margin: 0 0 12px; font-size: 34px; line-height: 1.15; color: hsl(var(--sunset-article-ink)); }
.sunset-region-hero p { margin: 0 0 18px; color: hsl(var(--sunset-muted-foreground)); max-width: 560px; line-height: 1.6; }
.sunset-region-main { padding: 20px; }
.cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 28px; }
@media (max-width: 640px) { .cards { grid-template-columns: 1fr; } .sunset-region-gnb { display: none; } }
.sunset-block-card { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-card-foreground)); border: 1px solid hsl(var(--sunset-border)); border-radius: var(--sunset-radius); padding: 16px; }
.sunset-block-card .cat { color: hsl(var(--sunset-article-accent)); font-size: 12px; font-weight: 700; margin: 0 0 6px; }
.sunset-block-card h3 { margin: 0 0 8px; font-size: 16px; }
.sunset-block-card p { margin: 0; color: hsl(var(--sunset-muted-foreground)); font-size: 13px; }
.sunset-region-article { max-width: var(--sunset-article-width); margin: 0 auto; }
.sunset-region-article h1 { font-size: 30px; margin: 0 0 14px; color: hsl(var(--sunset-article-ink)); }
.sunset-block-heading h2 { font-size: 22px; margin: 24px 0 10px; }
.sunset-block-rich-text { line-height: 1.8; }
.sunset-block-quote { margin: 20px 0; border-left: 3px solid hsl(var(--sunset-amber)); padding-left: 16px; font-size: 18px; }
.sunset-block-cta { background: hsl(var(--sunset-ink)); color: #fff; border-radius: var(--sunset-radius); padding: 22px; margin: 24px 0; }
.sunset-block-cta a { display: inline-block; background: hsl(var(--sunset-primary)); color: hsl(var(--sunset-primary-foreground)); padding: 10px 20px; border-radius: var(--sunset-radius); text-decoration: none; font-weight: 700; }
.sunset-block-table table { width: 100%; border-collapse: collapse; font-size: 14px; }
.sunset-block-table th, .sunset-block-table td { border: 1px solid hsl(var(--sunset-border)); padding: 8px 10px; text-align: left; }
.sunset-block-table th { background: hsl(var(--sunset-muted)); }
.sunset-region-footer { display: flex; justify-content: space-between; gap: 16px; padding: 20px; border-top: 1px solid hsl(var(--sunset-border)); color: hsl(var(--sunset-muted-foreground)); font-size: 13px; }
`;

const BODY_HTML = `
<div class="sunset-screen-home">
  <header class="sunset-region-header" data-css-keys=".sunset-region-header --sunset-ink --sunset-amber">
    <span class="brand"><i></i>SUNSET CMS</span>
    <nav class="sunset-region-gnb" data-css-keys=".sunset-region-gnb --sunset-amber">
      <a href="#" aria-current="page">소개</a><a href="#">공지사항</a><a href="#">가이드</a><a href="#">FAQ</a><a href="#">자료실</a>
    </nav>
  </header>
  <section class="sunset-region-hero" data-css-keys=".sunset-region-hero --sunset-paper --sunset-article-ink">
    <p class="eyebrow">Sunset CMS</p>
    <h1>기본 CMS 솔루션, AI 검색에 특화되다</h1>
    <p>콘텐츠 작성부터 발행, 통계까지 한곳에서 운영하는 범용 CMS입니다. 같은 HTML이 테마 CSS만으로 완전히 다르게 보입니다.</p>
  </section>
  <main class="sunset-region-main" data-css-keys=".sunset-region-main --sunset-background --sunset-content-width">
    <div class="cards">
      <article class="sunset-block-card" data-sunset-block="CARD" data-css-keys=".sunset-block-card --sunset-card --sunset-border --sunset-radius">
        <p class="cat">공지사항</p><h3>새 기능 안내</h3><p>2026.12.30 · sunset</p>
      </article>
      <article class="sunset-block-card" data-sunset-block="CARD" data-css-keys=".sunset-block-card --sunset-card --sunset-border --sunset-radius">
        <p class="cat">가이드</p><h3>메뉴별 사용 가이드</h3><p>2026.12.30 · sunset</p>
      </article>
      <article class="sunset-block-card" data-sunset-block="CARD" data-css-keys=".sunset-block-card --sunset-card --sunset-border --sunset-radius">
        <p class="cat">자료실</p><h3>서식 모음</h3><p>2026.12.30 · sunset</p>
      </article>
    </div>
    <article class="sunset-screen-article sunset-region-article" data-css-keys=".sunset-screen-article .sunset-region-article --sunset-article-width">
      <h1>게시물 제목이 이렇게 보입니다</h1>
      <div class="sunset-block-rich-text" data-sunset-block="RICH_TEXT" data-css-keys=".sunset-block-rich-text --sunset-article-link">
        <p>본문 글자와 <a href="#">링크 색상</a>이 테마 키를 따라 바뀝니다. 블록·영역·화면 선택자로 레이아웃과 타이포까지 바꿀 수 있습니다.</p>
      </div>
      <div class="sunset-block-heading" data-sunset-block="HEADING" data-css-keys=".sunset-block-heading"><h2>중간 제목</h2></div>
      <blockquote class="sunset-block-quote" data-sunset-block="QUOTE" data-css-keys=".sunset-block-quote --sunset-amber">인용구는 테마마다 전혀 다른 얼굴을 갖습니다.</blockquote>
      <div class="sunset-block-table" data-sunset-block="TABLE" data-css-keys=".sunset-block-table --sunset-border">
        <table><thead><tr><th>범위</th><th>우선순위</th></tr></thead>
        <tbody><tr><td>게시물</td><td>1</td></tr><tr><td>메뉴</td><td>2</td></tr></tbody></table>
      </div>
      <div class="sunset-block-cta" data-sunset-block="CTA" data-css-keys=".sunset-block-cta --sunset-primary --sunset-radius">
        <p style="margin:0 0 14px;font-weight:700">지금 시작해 보세요</p>
        <a href="#">시작하기</a>
      </div>
    </article>
  </main>
  <footer class="sunset-region-footer" data-css-keys=".sunset-region-footer --sunset-ink-2">
    <span>SUNSET CMS</span><span>개인정보처리방침 · 이용약관</span>
  </footer>
</div>
<script>
document.addEventListener('mouseover', function (event) {
  var el = event.target.closest('[data-css-keys]');
  parent.postMessage({ type: 'sunset-css-theme-hover', keys: el ? el.getAttribute('data-css-keys') : '' }, '*');
});
document.addEventListener('click', function (event) { event.preventDefault(); });
</script>`;

/** 테마 CSS를 적용한 미리보기 문서(iframe srcDoc용). */
export function buildCssThemePreviewHtml(cssText: string): string {
  // 테마 CSS가 style 요소를 닫고 빠져나가지 못하게 막는다(백엔드도 차단).
  const safeCss = cssText.replace(/<\/style/gi, '<\\/style');
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${DEFAULT_TOKENS_CSS}</style><style>${BASE_CSS}</style><style>${safeCss}</style></head><body>${BODY_HTML}</body></html>`;
}
