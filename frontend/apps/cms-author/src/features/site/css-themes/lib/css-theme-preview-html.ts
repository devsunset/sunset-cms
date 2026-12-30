/**
 * CSS 테마 미리보기용 공개 화면 축소 모형 HTML.
 *
 * 실제 공개 화면(cms-publish layout + SiteChrome + ContentArticleView)과
 * 같은 중첩 구조를 쓴다. 테마 선택자의 조상 체인이 실제와 다르면
 * 미리보기에서만 적용되거나 실제에서만 적용되는 규칙이 생기기 때문이다.
 *
 * 실제 구조:
 *   body > div(세로 flex)
 *     ├─ header.sunset-region-header
 *     │    ├─ 유틸 바 > .shell > nav
 *     │    ├─ .shell(마스헤드: 로고·검색)
 *     │    └─ GNB 행 > nav.sunset-region-gnb.shell > span > a (+ .sunset-region-lnb)
 *     └─ div(스크롤) > div(세로 flex)
 *          ├─ main.sunset-region-main > .shell
 *          │    ├─ section.sunset-region-banner
 *          │    ├─ div.sunset-screen-home > section.sunset-region-hero …
 *          │    ├─ nav.sunset-region-breadcrumb
 *          │    ├─ article.sunset-screen-article.sunset-region-article
 *          │    │    └─ div(본문) > div > 블록 루트(.sunset-block-*) > 안쪽 요소
 *          │    ├─ div.sunset-screen-not-found / div.sunset-screen-error
 *          ├─ div.sunset-region-popup
 *          └─ footer.sunset-region-footer > .shell
 *
 * 블록 키는 래퍼가 아니라 실제 루트 요소(article/section/figure 등)에
 * 붙고, 그 안쪽 구조(h3·p·div>table·details)까지 실제와 같게 둔다.
 * 테마 CSS는 <style id="sunset-theme-css">에 들어가며, 편집 중에는
 * iframe을 다시 로드하지 않고 postMessage로 이 style만 교체한다.
 */

import { CSS_THEME_TOKEN_DEFS } from '@sunset/cms-theme/css-theme-keys';

/** 미리보기 iframe -> 부모: 호버한 영역의 CSS 키 목록. */
export const CSS_THEME_HOVER_MESSAGE_TYPE = 'sunset-css-theme-hover';
/** 부모 -> 미리보기 iframe: 테마 CSS만 교체(리로드·스크롤 초기화 없음). */
export const CSS_THEME_SET_CSS_MESSAGE_TYPE = 'sunset-css-theme-set-css';
export const CSS_THEME_PREVIEW_STYLE_ID = 'sunset-theme-css';

/** 테마 미적용 시 공개 화면 기본값(계약 기본값). */
const DEFAULT_TOKENS_CSS = `:root {\n${CSS_THEME_TOKEN_DEFS.map(
  (def) => `  ${def.key}: ${def.defaultValue};`,
).join('\n')}\n}`;

/*
 * 공개 화면 기본 스타일 축소판. 셸 너비·헤더/푸터 골격·블록 루트 기본값
 * (cms-theme block-roots.css와 같은 규칙)을 흉내 낸다. 테마 CSS가 이
 * 뒤에 오므로 같은 선택자는 테마가 이긴다.
 */
const BASE_CSS = `
* { box-sizing: border-box; }
body { margin: 0; font-family: var(--sunset-font-sans); background: hsl(var(--sunset-background)); color: hsl(var(--sunset-foreground)); }
a { color: hsl(var(--sunset-article-link)); }
.shell { margin-inline: auto; width: 100%; max-width: var(--sunset-content-width, 1240px); padding-inline: 24px; }
.sunset-region-header { background: hsl(var(--sunset-card)); }
.sunset-region-header .util { border-bottom: 1px solid hsl(var(--sunset-border)); color: hsl(var(--sunset-muted-foreground)); font-size: 12px; }
.sunset-region-header .util .shell { display: flex; height: 36px; align-items: center; justify-content: flex-end; gap: 16px; }
.sunset-region-header .util a { color: inherit; text-decoration: none; }
.sunset-region-header .masthead { display: flex; align-items: center; gap: 12px; padding-block: 14px; }
.sunset-region-header .brand { display: flex; align-items: center; gap: 10px; font-size: 22px; font-weight: 700; letter-spacing: -0.02em; color: hsl(var(--sunset-foreground)); text-decoration: none; }
.sunset-region-header .brand i { width: 34px; height: 34px; border-radius: 10px; background: hsl(var(--sunset-amber)); display: inline-block; }
.sunset-region-header .search { margin-left: auto; border: 1px solid hsl(var(--sunset-input)); border-radius: 999px; padding: 8px 16px; color: hsl(var(--sunset-muted-foreground)); font-size: 13px; }
.sunset-region-header .gnb-row { border-block: 1px solid hsl(var(--sunset-border)); }
.sunset-region-gnb { display: flex; align-items: stretch; gap: 4px; }
.sunset-region-gnb > span { display: flex; position: relative; }
.sunset-region-gnb a { display: inline-flex; align-items: center; padding: 12px 14px; color: hsl(var(--sunset-foreground)); text-decoration: none; font-size: 15px; font-weight: 600; }
.sunset-region-gnb a[aria-current="page"] { color: hsl(var(--sunset-primary)); box-shadow: inset 0 -2px 0 hsl(var(--sunset-amber)); }
.sunset-region-lnb { margin: 0; padding: 6px 0 10px 14px; list-style: none; border-left: 1px solid hsl(var(--sunset-border)); font-size: 13px; }
.sunset-region-lnb a { padding: 4px 8px; font-size: 13px; font-weight: 500; color: hsl(var(--sunset-muted-foreground)); }
.sunset-region-main { background: hsl(var(--sunset-paper)); }
.sunset-region-main > .shell { padding-top: 28px; padding-bottom: 44px; }
.sunset-region-banner { margin-bottom: 24px; border-radius: var(--sunset-radius); background: hsl(var(--sunset-ink)); color: #fff; padding: 14px 20px; font-size: 14px; font-weight: 600; }
.sunset-screen-home { display: block; }
.sunset-region-hero { padding: 24px 0 8px; }
.sunset-region-hero .eyebrow { color: hsl(var(--sunset-article-accent)); font-size: 12px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; margin: 0 0 12px; }
.sunset-region-hero h1 { margin: 0 0 14px; font-size: 44px; line-height: 1.08; letter-spacing: -0.02em; color: hsl(var(--sunset-foreground)); }
.sunset-region-hero p.lead { margin: 0 0 20px; color: hsl(var(--sunset-muted-foreground)); max-width: 600px; line-height: 1.65; font-size: 16px; }
.sunset-region-hero .cta-row { display: flex; gap: 12px; flex-wrap: wrap; }
.sunset-region-hero .cta-row a { display: inline-flex; align-items: center; height: 44px; padding-inline: 24px; border-radius: 999px; background: hsl(var(--sunset-foreground)); color: hsl(var(--sunset-background)); text-decoration: none; font-size: 14px; font-weight: 600; }
.cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin: 28px 0 8px; }
@media (max-width: 640px) { .cards { grid-template-columns: 1fr; } .sunset-region-gnb { display: none; } .sunset-region-hero h1 { font-size: 32px; } }
.sunset-block-card { display: flex; flex-direction: column; height: 100%; background: hsl(var(--sunset-card)); color: hsl(var(--sunset-card-foreground)); border: 1px solid hsl(var(--sunset-border)); border-radius: 12px; padding: 24px; }
.sunset-block-card h3 { margin: 0; font-size: 17px; letter-spacing: -0.01em; }
.sunset-block-card p { margin: 8px 0 0; color: hsl(var(--sunset-muted-foreground)); font-size: 14px; line-height: 1.6; flex: 1; }
.sunset-block-card a { color: hsl(var(--sunset-primary)); font-size: 14px; font-weight: 600; text-decoration: none; }
.sunset-region-breadcrumb { margin: 36px 0 14px; color: hsl(var(--sunset-muted-foreground)); font-size: 13px; }
.sunset-region-breadcrumb a { color: inherit; text-decoration: none; }
.sunset-region-article { max-width: var(--sunset-article-width, 960px); margin-inline: auto; width: 100%; }
.sunset-region-article header h1 { font-size: 36px; line-height: 1.15; margin: 0 0 12px; letter-spacing: -0.02em; color: hsl(var(--sunset-foreground)); }
.sunset-region-article .meta { color: hsl(var(--sunset-muted-foreground)); font-size: 13px; border-bottom: 1px solid hsl(var(--sunset-border)); padding-bottom: 18px; }
.sunset-article-body { padding-block: 28px; }
.sunset-article-body > div + div { margin-top: 24px; }
.sunset-block-heading { font-size: 26px; line-height: 1.3; letter-spacing: -0.01em; margin: 0; }
.sunset-block-rich-text { line-height: 1.8; font-size: 16px; }
.sunset-block-rich-text p { margin: 0; }
.sunset-block-quote { margin: 0; border-left: 2px solid hsl(var(--sunset-amber)); padding: 4px 8px 4px 24px; }
.sunset-block-quote blockquote { margin: 0; font-size: 20px; line-height: 1.55; letter-spacing: -0.01em; }
.sunset-block-quote figcaption { margin-top: 10px; color: hsl(var(--sunset-muted-foreground)); font-size: 14px; }
.sunset-block-table { margin: 0; border: 1px solid hsl(var(--sunset-border)); border-radius: 8px; overflow: hidden; }
.sunset-block-table > h3 { margin: 0; padding: 16px 16px 0; font-size: 17px; }
.sunset-block-table > div { border: 0; border-radius: 0; overflow-x: auto; margin-top: 12px; }
.sunset-block-table table { width: 100%; border-collapse: collapse; font-size: 14px; }
.sunset-block-table th, .sunset-block-table td { padding: 12px 16px; text-align: left; }
.sunset-block-table thead tr { background: hsl(var(--sunset-muted)); }
.sunset-block-table tbody tr { border-top: 1px solid hsl(var(--sunset-border)); }
.sunset-block-accordion { border-top: 1px solid hsl(var(--sunset-border)); border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-block-accordion > details { border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-block-accordion > details:last-child { border-bottom: 0; }
.sunset-block-accordion summary { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 44px; padding-block: 14px; cursor: pointer; list-style: none; font-size: 16px; font-weight: 500; }
.sunset-block-accordion summary::-webkit-details-marker { display: none; }
.sunset-block-accordion details p { margin: 0; padding: 0 32px 18px 0; color: hsl(var(--sunset-muted-foreground)); font-size: 15px; line-height: 1.65; }
.sunset-block-cta { border-radius: 12px; background: hsl(var(--sunset-ink)); color: #fff; padding: 36px 40px; }
.sunset-block-cta h3 { margin: 0; font-size: 26px; line-height: 1.3; color: inherit; }
.sunset-block-cta p { margin: 12px 0 0; max-width: 560px; line-height: 1.65; color: color-mix(in srgb, currentColor 70%, transparent); }
.sunset-block-cta .actions { margin-top: 24px; }
.sunset-block-cta a { display: inline-flex; align-items: center; height: 44px; padding-inline: 24px; border-radius: 999px; background: #fff; color: hsl(var(--sunset-ink)); text-decoration: none; font-weight: 600; font-size: 14px; }
.sunset-screen-not-found, .sunset-screen-error { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; padding: 56px 0; text-align: center; border-top: 1px dashed hsl(var(--sunset-border)); margin-top: 40px; }
.sunset-screen-not-found .code, .sunset-screen-error .code { margin: 0; font-size: 56px; font-weight: 600; color: hsl(var(--sunset-muted-foreground)); font-variant-numeric: tabular-nums; }
.sunset-screen-not-found h2, .sunset-screen-error h2 { margin: 0; font-size: 20px; }
.sunset-screen-not-found a, .sunset-screen-error a { border-radius: 8px; background: hsl(var(--sunset-primary)); color: hsl(var(--sunset-primary-foreground)); padding: 9px 18px; font-size: 14px; font-weight: 600; text-decoration: none; }
.sunset-region-popup { margin: 0 auto 24px; width: min(420px, calc(100% - 48px)); border: 1px solid hsl(var(--sunset-border)); border-radius: 12px; background: hsl(var(--sunset-card)); color: hsl(var(--sunset-card-foreground)); padding: 20px 22px; box-shadow: 0 18px 40px -18px hsl(var(--sunset-shadow) / 0.4); }
.sunset-region-popup h2 { margin: 0 0 8px; font-size: 17px; }
.sunset-region-popup p { margin: 0; color: hsl(var(--sunset-muted-foreground)); font-size: 14px; line-height: 1.6; }
.sunset-region-footer { border-top: 1px solid hsl(var(--sunset-border)); background: hsl(var(--sunset-background)); }
.sunset-region-footer .cols { display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-start; justify-content: space-between; padding-block: 36px; }
.sunset-region-footer .brand { display: flex; align-items: center; gap: 10px; font-size: 20px; font-weight: 700; color: hsl(var(--sunset-foreground)); text-decoration: none; }
.sunset-region-footer .brand i { width: 32px; height: 32px; border-radius: 9px; background: hsl(var(--sunset-amber)); display: inline-block; }
.sunset-region-footer nav ul { display: flex; flex-wrap: wrap; gap: 20px; margin: 0; padding: 0; list-style: none; }
.sunset-region-footer nav a { color: hsl(var(--sunset-muted-foreground)); text-decoration: none; font-size: 14px; }
.sunset-region-footer .legal { border-top: 1px solid hsl(var(--sunset-border)); padding-block: 22px; color: hsl(var(--sunset-muted-foreground)); font-size: 12px; display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; }
`;

const BODY_HTML = `
<div style="display:flex;flex-direction:column;min-height:100%">
  <header class="sunset-region-header" data-css-keys=".sunset-region-header --sunset-ink --sunset-amber">
    <div class="util"><div class="shell">
      <nav aria-label="보조 메뉴"><a href="#">전체 콘텐츠</a> · <a href="#">검색</a> · <a href="#">사이트맵</a></nav>
    </div></div>
    <div class="shell masthead">
      <a class="brand" href="#"><i></i>SUNSET CMS</a>
      <span class="search">검색어를 입력하세요</span>
    </div>
    <div class="gnb-row">
      <nav class="sunset-region-gnb shell" aria-label="주 메뉴" data-css-keys=".sunset-region-gnb --sunset-amber">
        <span><a href="#" aria-current="page">소개</a></span>
        <span><a href="#">공지사항</a></span>
        <span><a href="#">가이드</a></span>
        <span><a href="#">FAQ</a></span>
        <span><a href="#">자료실</a></span>
      </nav>
      <div class="shell">
        <ul class="sunset-region-lnb" data-css-keys=".sunset-region-lnb">
          <li><a href="#">메뉴별 사용 가이드</a></li>
          <li><a href="#">운영 정책</a></li>
        </ul>
      </div>
    </div>
  </header>
  <div style="flex:1">
    <div style="display:flex;flex-direction:column;min-height:100%">
      <main class="sunset-region-main" data-css-keys=".sunset-region-main --sunset-paper --sunset-content-width">
        <div class="shell">
          <section class="sunset-region-banner" data-css-keys=".sunset-region-banner --sunset-ink">새 기능 안내 배너가 이 자리에 표시됩니다.</section>
          <div class="sunset-screen-home" data-css-keys=".sunset-screen-home">
            <section class="sunset-region-hero" data-css-keys=".sunset-region-hero --sunset-article-accent">
              <p class="eyebrow">Sunset CMS</p>
              <h1>기본 CMS 솔루션,<br>AI 검색에 특화되다</h1>
              <p class="lead">콘텐츠 작성부터 발행, 통계까지 한곳에서 운영하는 범용 CMS입니다. 같은 HTML이 테마 CSS만으로 완전히 다르게 보입니다.</p>
              <div class="cta-row"><a href="#">시작하기</a></div>
            </section>
            <div class="cards">
              <article class="sunset-block-card" data-sunset-block="CARD" data-css-keys=".sunset-block-card --sunset-card --sunset-border --sunset-radius">
                <h3>새 기능 안내</h3><p>공지사항 · 2026.12.30 · sunset</p>
                <div style="margin-top:16px"><a href="#">자세히 보기</a></div>
              </article>
              <article class="sunset-block-card" data-sunset-block="CARD" data-css-keys=".sunset-block-card --sunset-card --sunset-border --sunset-radius">
                <h3>메뉴별 사용 가이드</h3><p>가이드 · 2026.12.30 · sunset</p>
                <div style="margin-top:16px"><a href="#">자세히 보기</a></div>
              </article>
              <article class="sunset-block-card" data-sunset-block="CARD" data-css-keys=".sunset-block-card --sunset-card --sunset-border --sunset-radius">
                <h3>서식 모음</h3><p>자료실 · 2026.12.30 · sunset</p>
                <div style="margin-top:16px"><a href="#">자세히 보기</a></div>
              </article>
            </div>
          </div>
          <nav class="sunset-region-breadcrumb" aria-label="현재 위치" data-css-keys=".sunset-region-breadcrumb">
            <a href="#">홈</a> › <a href="#">가이드</a> › <span aria-current="page">게시물 제목</span>
          </nav>
          <article class="sunset-screen-article sunset-region-article" data-css-keys=".sunset-screen-article .sunset-region-article --sunset-article-width">
            <header>
              <h1>게시물 제목이 이렇게 보입니다</h1>
              <p class="meta">2026.12.30 · sunset</p>
            </header>
            <div class="sunset-article-body">
              <div><div class="sunset-block-rich-text rich-text-html" data-sunset-block="RICH_TEXT" data-css-keys=".sunset-block-rich-text --sunset-article-link">
                <p>본문 글자와 <a href="#">링크 색상</a>이 테마 키를 따라 바뀝니다. 블록·영역·화면 선택자로 레이아웃과 타이포까지 바꿀 수 있습니다.</p>
              </div></div>
              <div><h2 class="sunset-block-heading" data-sunset-block="HEADING" data-css-keys=".sunset-block-heading">중간 제목</h2></div>
              <div><figure class="sunset-block-quote" data-sunset-block="QUOTE" data-css-keys=".sunset-block-quote --sunset-amber">
                <blockquote>&ldquo;인용구는 테마마다 전혀 다른 얼굴을 갖습니다.&rdquo;</blockquote>
                <figcaption>— sunset</figcaption>
              </figure></div>
              <div><figure class="sunset-block-table" data-sunset-block="TABLE" data-css-keys=".sunset-block-table --sunset-border">
                <h3>적용 범위 우선순위</h3>
                <div><table><thead><tr><th scope="col">범위</th><th scope="col">우선순위</th></tr></thead>
                <tbody><tr><td>게시물</td><td>1</td></tr><tr><td>메뉴</td><td>2</td></tr><tr><td>메인</td><td>3</td></tr><tr><td>전체</td><td>4</td></tr></tbody></table></div>
              </figure></div>
              <div><div class="sunset-block-accordion" data-sunset-block="ACCORDION" data-css-keys=".sunset-block-accordion --sunset-border">
                <details open><summary>자주 묻는 질문<span aria-hidden="true">+</span></summary><p>답변이 이 자리에 표시됩니다. 아코디언 경계는 루트와 항목 구분선으로만 그려집니다.</p></details>
                <details><summary>두 번째 질문<span aria-hidden="true">+</span></summary><p>두 번째 답변입니다.</p></details>
              </div></div>
              <div><section class="sunset-block-cta" data-sunset-block="CTA" data-css-keys=".sunset-block-cta --sunset-ink --sunset-primary --sunset-radius">
                <h3>지금 시작해 보세요</h3>
                <p>샘플 테마를 내려받아 수정하거나 직접 업로드해 전체·메인·메뉴·게시물 범위에 적용할 수 있습니다.</p>
                <div class="actions"><a href="#">시작하기</a></div>
              </section></div>
            </div>
          </article>
          <div class="sunset-screen-not-found" data-css-keys=".sunset-screen-not-found">
            <p class="code">404</p>
            <h2>페이지를 찾을 수 없습니다</h2>
            <a href="#">홈으로</a>
          </div>
          <div class="sunset-screen-error" data-css-keys=".sunset-screen-error --sunset-destructive">
            <p class="code">500</p>
            <h2>일시적인 오류가 발생했습니다</h2>
            <a href="#">다시 시도</a>
          </div>
        </div>
      </main>
      <div class="sunset-region-popup" role="dialog" aria-label="팝업 예시" data-css-keys=".sunset-region-popup --sunset-popover --sunset-radius">
        <h2>팝업 제목</h2>
        <p>공개 사이트 팝업이 이 모습으로 표시됩니다.</p>
      </div>
      <footer class="sunset-region-footer" data-css-keys=".sunset-region-footer --sunset-ink">
        <div class="shell">
          <div class="cols">
            <a class="brand" href="#"><i></i>SUNSET CMS</a>
            <nav aria-label="푸터 메뉴"><ul>
              <li><a href="#">전체 콘텐츠</a></li>
              <li><a href="#">검색</a></li>
              <li><a href="#">사이트맵</a></li>
            </ul></nav>
          </div>
          <div class="legal"><span>© 2026 SUNSET CMS. All rights reserved.</span><span>개인정보처리방침 · 이용약관</span></div>
        </div>
      </footer>
    </div>
  </div>
</div>
<script>
document.addEventListener('mouseover', function (event) {
  var el = event.target.closest('[data-css-keys]');
  parent.postMessage({ type: '${CSS_THEME_HOVER_MESSAGE_TYPE}', keys: el ? el.getAttribute('data-css-keys') : '' }, '*');
});
document.addEventListener('click', function (event) { event.preventDefault(); });
window.addEventListener('message', function (event) {
  var data = event.data;
  if (!data || data.type !== '${CSS_THEME_SET_CSS_MESSAGE_TYPE}') return;
  if (typeof data.cssText !== 'string' || data.cssText.length > 1048576) return;
  var style = document.getElementById('${CSS_THEME_PREVIEW_STYLE_ID}');
  if (style) style.textContent = data.cssText;
});
</script>`;

/** 테마 CSS를 적용한 미리보기 문서(iframe srcDoc용). */
export function buildCssThemePreviewHtml(cssText: string): string {
  // 테마 CSS가 style 요소를 닫고 빠져나가지 못하게 막는다(백엔드도 차단).
  const safeCss = cssText.replace(/<\/style/gi, '<\\/style');
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${DEFAULT_TOKENS_CSS}</style><style>${BASE_CSS}</style><style id="${CSS_THEME_PREVIEW_STYLE_ID}">${safeCss}</style></head><body>${BODY_HTML}</body></html>`;
}

const HOVER_KEY_PATTERN =
  /^(?:\.sunset-(?:block|region|screen)-[a-z0-9-]+|--sunset-[a-z0-9-]+)$/;

/**
 * iframe 호버 메시지의 keys를 검증한다. 출처(event.source) 검증은
 * 컴포넌트가 하고, 여기서는 키 패턴·개수·길이 상한만 걸러 임의 문자열이
 * 화면 칩으로 렌더되지 않게 한다.
 */
export function sanitizeCssThemeHoverKeys(raw: unknown): readonly string[] {
  if (typeof raw !== 'string' || raw.length > 512) return [];
  const keys = raw.split(' ').filter((key) => HOVER_KEY_PATTERN.test(key));
  return [...new Set(keys)].slice(0, 8);
}
