-- V8 CSS 테마 샘플 추가: 프리미엄 금융 포털형·디지털 뱅킹형 2종.
--
-- V4 샘플 5종에 더해 내장 샘플이 7종이 된다. 등록만 하고 어디에도
-- 할당하지 않으므로 공개 화면 모습은 바뀌지 않는다(적용은 운영자가 선택).
-- 같은 이름의 테마가 이미 있으면 건너뛴다(사용자 테마를 덮지 않음).
-- source는 V7에서 추가된 출처 열에 SAMPLE로 넣고, version은 1,
-- content_hash는 CSS 본문 SHA-256이다. 관리자 샘플(sample-themes.ts)과
-- 이름·설명·CSS 본문이 글자까지 같아야 하며 CI 키 검사가 대조한다.

INSERT INTO cms_css_theme (name, description, css_body, version, content_hash, source)
SELECT v.name, v.description, v.css_body, 1,
       encode(sha256(convert_to(v.css_body, 'UTF8')), 'hex'), 'SAMPLE'
FROM (VALUES
    ('프리미엄 금융 포털형', '흰 배경·짙은 블루와 골드 포인트·촘촘한 메뉴와 표의 대형 금융 포털형 디자인입니다.', $css$/* SUNSET CMS 샘플 테마 — 프리미엄 금융 포털형
   같은 HTML이 흰 배경·짙은 블루와 골드, 촘촘한 메뉴·빠른 메뉴 타일·
   지표 카드·공지 목록·금리 표가 돋보이는 밀도 높은 포털로 바뀝니다. */
:root {
  --sunset-background: 0 0% 100%;
  --sunset-foreground: 222 40% 14%;
  --sunset-card: 0 0% 100%;
  --sunset-card-foreground: 222 40% 14%;
  --sunset-popover: 0 0% 100%;
  --sunset-popover-foreground: 222 40% 14%;
  --sunset-primary: 221 83% 38%;
  --sunset-primary-foreground: 0 0% 100%;
  --sunset-secondary: 214 45% 94%;
  --sunset-secondary-foreground: 222 45% 18%;
  --sunset-muted: 214 40% 96%;
  --sunset-muted-foreground: 218 18% 40%;
  --sunset-accent: 42 70% 92%;
  --sunset-accent-foreground: 36 60% 24%;
  --sunset-destructive: 4 65% 42%;
  --sunset-destructive-foreground: 0 0% 100%;
  --sunset-border: 214 30% 86%;
  --sunset-input: 214 25% 72%;
  --sunset-ring: 221 83% 45%;
  --sunset-radius: 0.375rem;
  --sunset-ink: 224 64% 12%;
  --sunset-amber: 42 88% 48%;
  --sunset-coral: 221 83% 48%;
  --sunset-paper: 214 50% 97%;
  --sunset-shadow: 224 50% 18%;
  --sunset-article-link: 221 83% 36%;
  --sunset-article-accent: 36 85% 34%;
  --sunset-article-ink: 224 55% 12%;
  --sunset-content-width: 1320px;
  --sunset-article-width: 1020px;
}
body { background: hsl(var(--sunset-background)); color: hsl(var(--sunset-foreground)); letter-spacing: -0.01em; }
::selection { background: hsl(var(--sunset-amber)); color: hsl(var(--sunset-ink)); }
:focus-visible { outline: 3px solid hsl(var(--sunset-ring)); outline-offset: 2px; }
.sunset-region-header { background: hsl(var(--sunset-card)); border-bottom: 2px solid hsl(var(--sunset-ink)); }
.sunset-region-header a { color: hsl(var(--sunset-foreground)); }
.sunset-region-header input { background: hsl(var(--sunset-muted)); border: 1px solid hsl(var(--sunset-input)); border-radius: var(--sunset-radius); padding: 0.5rem 0.75rem; color: hsl(var(--sunset-foreground)); }
.sunset-region-gnb { border-top: 1px solid hsl(var(--sunset-border)); font-size: 0.95rem; }
.sunset-region-gnb a { padding: 0.7rem 1rem; font-weight: 700; color: hsl(var(--sunset-ink)); }
.sunset-region-gnb a:hover { color: hsl(var(--sunset-primary)); background: hsl(var(--sunset-secondary)); }
.sunset-region-gnb a[aria-current] { color: hsl(var(--sunset-primary)); box-shadow: inset 0 -3px 0 hsl(var(--sunset-amber)); }
.sunset-region-lnb { background: hsl(var(--sunset-card)); border-top: 3px solid hsl(var(--sunset-amber)); box-shadow: 0 24px 48px -24px hsl(var(--sunset-shadow) / 0.35); font-size: 0.9rem; }
.sunset-region-lnb a { padding: 0.45rem 0.7rem; border-radius: var(--sunset-radius); color: hsl(var(--sunset-foreground)); }
.sunset-region-lnb a:hover { background: hsl(var(--sunset-accent)); color: hsl(var(--sunset-accent-foreground)); }
.sunset-region-main { background: hsl(var(--sunset-paper)); }
.sunset-region-banner { background: hsl(var(--sunset-accent)); color: hsl(var(--sunset-accent-foreground)); border-left: 5px solid hsl(var(--sunset-amber)); border-radius: var(--sunset-radius); padding: 0.85rem 1.1rem; font-weight: 700; }
.sunset-region-hero { background: linear-gradient(118deg, hsl(var(--sunset-ink)) 0%, hsl(224 70% 20%) 55%, hsl(var(--sunset-primary)) 100%); color: hsl(0 0% 100%); border-radius: 0.5rem; border-bottom: 4px solid hsl(var(--sunset-amber)); padding: 3rem 2.5rem; box-shadow: 0 28px 56px -32px hsl(var(--sunset-shadow) / 0.55); }
.sunset-region-hero h1 { color: hsl(0 0% 100%); font-size: clamp(2rem, 4.5vw, 3.4rem); font-weight: 800; line-height: 1.12; letter-spacing: -0.03em; }
.sunset-region-hero h2, .sunset-region-hero h3 { color: hsl(0 0% 100%); }
.sunset-region-hero p, .sunset-region-hero li { color: hsl(214 75% 90%); line-height: 1.65; }
.sunset-region-hero a { display: inline-flex; align-items: center; background: hsl(var(--sunset-amber)); color: hsl(var(--sunset-ink)); border-radius: var(--sunset-radius); padding: 0.75rem 1.5rem; font-weight: 800; text-decoration: none; }
.sunset-region-hero aside { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-card-foreground)); border-radius: 0.5rem; padding: 1.25rem; box-shadow: 0 18px 36px -20px hsl(var(--sunset-shadow) / 0.5); }
.sunset-region-hero aside :is(h2, h3, p, li, span, strong) { color: hsl(var(--sunset-card-foreground)); }
.sunset-region-hero aside a { background: transparent; color: hsl(var(--sunset-primary)); padding: 0; font-weight: 700; }
.sunset-region-breadcrumb { font-size: 0.85rem; color: hsl(var(--sunset-muted-foreground)); }
.sunset-region-breadcrumb a { color: hsl(var(--sunset-muted-foreground)); }
.sunset-region-breadcrumb [aria-current] { color: hsl(var(--sunset-ink)); font-weight: 700; }
.sunset-region-article { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-radius: 0.5rem; padding: 2rem; }
.sunset-region-article h1 { color: hsl(var(--sunset-article-ink)); font-weight: 800; letter-spacing: -0.03em; }
.sunset-region-article h2 { color: hsl(var(--sunset-article-ink)); border-bottom: 2px solid hsl(var(--sunset-ink)); padding-bottom: 0.35em; }
.sunset-region-article a { color: hsl(var(--sunset-article-link)); text-underline-offset: 3px; }
.sunset-region-popup { background: hsl(var(--sunset-popover)); color: hsl(var(--sunset-popover-foreground)); border-top: 4px solid hsl(var(--sunset-amber)); border-radius: 0.75rem; box-shadow: 0 32px 64px -28px hsl(var(--sunset-shadow) / 0.55); padding: 1.75rem; }
.sunset-region-popup h2 { color: hsl(var(--sunset-ink)); }
.sunset-region-footer { background: hsl(var(--sunset-ink)); color: hsl(214 40% 82%); border-top: 3px solid hsl(var(--sunset-amber)); font-size: 0.9rem; }
.sunset-region-footer :is(a, p, span, li) { color: hsl(214 40% 82%); }
.sunset-region-footer a:hover { color: hsl(var(--sunset-amber)); }
.sunset-block-heading { color: hsl(var(--sunset-ink)); font-size: 1.35rem; font-weight: 800; letter-spacing: -0.02em; border-left: 4px solid hsl(var(--sunset-amber)); padding-left: 0.65rem; }
.sunset-block-rich-text { line-height: 1.75; }
.sunset-block-rich-text strong { color: hsl(var(--sunset-ink)); }
.sunset-block-card { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-card-foreground)); border: 1px solid hsl(var(--sunset-border)); border-top: 3px solid hsl(var(--sunset-amber)); border-radius: 0.5rem; box-shadow: 0 14px 28px -22px hsl(var(--sunset-shadow) / 0.45); padding: 1.25rem; }
.sunset-block-card h3 { color: hsl(var(--sunset-ink)); font-size: 1.05rem; font-weight: 800; }
.sunset-block-card p { color: hsl(var(--sunset-muted-foreground)); font-size: 0.9rem; line-height: 1.6; }
.sunset-block-card a { color: hsl(var(--sunset-primary)); font-weight: 800; text-decoration: none; }
.sunset-block-card a::after { content: " →"; color: hsl(var(--sunset-article-accent)); }
.sunset-block-quick-links { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-radius: 0.5rem; padding: 1rem; box-shadow: 0 14px 28px -24px hsl(var(--sunset-shadow) / 0.4); }
.sunset-block-quick-links :is(ul, ol) { list-style: none; margin: 0; padding: 0; }
.sunset-block-quick-links li { min-width: 0; }
.sunset-block-quick-links :is(h3, h4) { color: hsl(var(--sunset-ink)); font-weight: 800; }
.sunset-block-quick-links a, .sunset-block-quick-links li > div { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.3rem; min-height: 4.5rem; height: 100%; padding: 0.8rem 0.5rem; background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-ink)); border: 1px solid hsl(var(--sunset-border)); border-radius: 0.5rem; font-weight: 800; font-size: 0.95rem; text-align: center; text-decoration: none; }
.sunset-block-quick-links a:hover { background: hsl(var(--sunset-primary)); border-color: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); }
.sunset-block-quick-links :is(a, li > div) :is(span, strong, small) { color: inherit; }
.sunset-block-stats { background: linear-gradient(118deg, hsl(var(--sunset-ink)), hsl(224 70% 22%)); color: hsl(0 0% 100%); border-radius: 0.5rem; border-bottom: 3px solid hsl(var(--sunset-amber)); padding: 1.5rem; }
.sunset-block-stats :is(ul, ol, dl) { list-style: none; margin: 0; padding: 0; }
.sunset-block-stats :is(h3, h4) { color: hsl(0 0% 100%); font-weight: 800; }
.sunset-block-stats li { background: hsl(0 0% 100% / 0.08); border: 1px solid hsl(0 0% 100% / 0.18); border-radius: 0.5rem; padding: 1.1rem 1rem; min-width: 0; }
.sunset-block-stats li > span, .sunset-block-stats :is(small, dt) { color: hsl(214 70% 86%); font-size: 0.85rem; font-weight: 600; }
.sunset-block-stats li > span:nth-of-type(2), .sunset-block-stats :is(strong, b, dd) { display: block; margin: 0.2rem 0; color: hsl(42 92% 62%); font-size: 1.9rem; font-weight: 800; line-height: 1.15; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.sunset-block-notice-list { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-top: 3px solid hsl(var(--sunset-primary)); border-radius: 0.5rem; padding: 0.5rem 1.25rem; }
.sunset-block-notice-list :is(ul, ol) { list-style: none; margin: 0; padding: 0; }
.sunset-block-notice-list li { border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-block-notice-list li:last-child { border-bottom: 0; }
.sunset-block-notice-list :is(h3, h4) { color: hsl(var(--sunset-ink)); font-weight: 800; }
.sunset-block-notice-list a, .sunset-block-notice-list li > div { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; padding: 0.7rem 0.25rem; color: hsl(var(--sunset-foreground)); font-weight: 600; text-decoration: none; }
.sunset-block-notice-list a:hover { background: hsl(var(--sunset-accent)); color: hsl(var(--sunset-primary)); }
.sunset-block-notice-list :is(time, small) { color: hsl(var(--sunset-muted-foreground)); font-size: 0.82rem; font-weight: 500; font-variant-numeric: tabular-nums; white-space: nowrap; }
.sunset-block-table { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-radius: 0.5rem; overflow: hidden; }
.sunset-block-table table { border-collapse: collapse; font-size: 0.92rem; font-variant-numeric: tabular-nums; }
.sunset-block-table th { background: hsl(var(--sunset-ink)); color: hsl(0 0% 100%); padding: 0.65rem 0.9rem; font-weight: 700; text-align: right; white-space: nowrap; }
.sunset-block-table th:first-child { text-align: left; }
.sunset-block-table td { padding: 0.65rem 0.9rem; text-align: right; border-top: 1px solid hsl(var(--sunset-border)); }
.sunset-block-table td:first-child { text-align: left; font-weight: 700; color: hsl(var(--sunset-ink)); }
.sunset-block-table tr:nth-child(even) td { background: hsl(var(--sunset-muted)); }
.sunset-block-table tbody tr:hover td { background: hsl(var(--sunset-accent)); }
.sunset-block-tabs [role="tablist"] { display: flex; flex-wrap: wrap; gap: 0.25rem; border-bottom: 2px solid hsl(var(--sunset-ink)); }
.sunset-block-tabs [role="tab"] { padding: 0.6rem 1.1rem; color: hsl(var(--sunset-muted-foreground)); font-weight: 700; background: transparent; border: 0; cursor: pointer; }
.sunset-block-tabs [role="tab"][aria-selected="true"] { color: hsl(var(--sunset-primary)); box-shadow: inset 0 -3px 0 hsl(var(--sunset-amber)); }
.sunset-block-tabs [role="tabpanel"] { padding-top: 1.25rem; }
.sunset-block-accordion { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-radius: 0.5rem; padding-inline: 1.25rem; }
.sunset-block-accordion details { border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-block-accordion details:last-child { border-bottom: 0; }
.sunset-block-accordion summary { padding-block: 1rem; color: hsl(var(--sunset-ink)); font-weight: 700; cursor: pointer; }
.sunset-block-accordion details[open] summary { color: hsl(var(--sunset-primary)); }
.sunset-block-cta { background: linear-gradient(118deg, hsl(var(--sunset-ink)), hsl(var(--sunset-primary))); color: hsl(0 0% 100%); border-radius: 0.5rem; padding: 2rem; }
.sunset-block-cta h3 { color: hsl(0 0% 100%); font-weight: 800; }
.sunset-block-cta p { color: hsl(214 75% 90%); }
.sunset-block-cta a, .sunset-block-cta button { display: inline-flex; align-items: center; background: hsl(var(--sunset-amber)); color: hsl(var(--sunset-ink)); border: 0; border-radius: var(--sunset-radius); padding: 0.75rem 1.6rem; font-weight: 800; text-decoration: none; cursor: pointer; }
.sunset-block-quote { background: hsl(var(--sunset-accent)); color: hsl(var(--sunset-accent-foreground)); border-left: 4px solid hsl(var(--sunset-amber)); border-radius: 0 var(--sunset-radius) var(--sunset-radius) 0; padding: 1rem 1.25rem; font-weight: 600; }
.sunset-block-list { line-height: 1.7; }
.sunset-block-list li { padding-block: 0.3rem; border-bottom: 1px dotted hsl(var(--sunset-border)); }
.sunset-block-list li::marker { color: hsl(var(--sunset-article-accent)); font-weight: 800; }
.sunset-block-image img, .sunset-block-gallery img { border: 1px solid hsl(var(--sunset-border)); border-radius: 0.5rem; }
.sunset-block-divider { border: 0; height: 2px; background: linear-gradient(90deg, hsl(var(--sunset-ink)), hsl(var(--sunset-amber))); }
.sunset-block-code { background: hsl(var(--sunset-ink)); color: hsl(214 70% 90%); border-radius: 0.5rem; padding: 1rem 1.25rem; font-size: 0.85rem; overflow-x: auto; }
.sunset-block-file-download { background: hsl(var(--sunset-secondary)); border: 1px dashed hsl(var(--sunset-input)); border-radius: var(--sunset-radius); padding: 0.9rem 1.1rem; }
.sunset-block-file-download a { color: hsl(var(--sunset-primary)); font-weight: 800; }
.sunset-block-banner { background: linear-gradient(118deg, hsl(var(--sunset-primary)), hsl(var(--sunset-ink))); color: hsl(0 0% 100%); border-radius: 0.5rem; padding: 1.5rem; }
.sunset-block-banner a { color: hsl(42 92% 68%); font-weight: 800; }
.sunset-block-layout-row { gap: 1.25rem; }
.sunset-block-layout-row > * { min-width: 0; }
.sunset-screen-home .sunset-block-card { height: 100%; }
.sunset-screen-not-found a, .sunset-screen-error a { background: hsl(var(--sunset-amber)); color: hsl(var(--sunset-ink)); border-radius: var(--sunset-radius); font-weight: 800; }
@media (max-width: 640px) {
  .sunset-region-hero { padding: 1.75rem 1.25rem; }
  .sunset-region-hero h1 { font-size: 1.9rem; }
  .sunset-region-article { padding: 1.25rem; }
  .sunset-block-heading { font-size: 1.2rem; }
  .sunset-block-quick-links a { min-height: 3.75rem; font-size: 0.9rem; }
  .sunset-block-stats { padding: 1.25rem; }
  .sunset-block-stats li > span:nth-of-type(2), .sunset-block-stats :is(strong, b, dd) { font-size: 1.5rem; }
  .sunset-block-notice-list { padding-inline: 1rem; }
  .sunset-block-table table { font-size: 0.85rem; }
  .sunset-block-table th, .sunset-block-table td { padding: 0.55rem 0.6rem; }
  .sunset-block-cta { padding: 1.5rem; }
  .sunset-block-tabs [role="tab"] { padding: 0.55rem 0.8rem; }
}
$css$),
    ('디지털 뱅킹형', '연한 블루그레이 배경·큰 둥근 카드·알약 버튼의 디지털 뱅킹형 디자인입니다.', $css$/* SUNSET CMS 샘플 테마 — 디지털 뱅킹형
   같은 HTML이 연한 블루그레이 배경 위 큰 둥근 카드와 알약 버튼,
   청록·블루 그라데이션의 앱처럼 부드럽고 넓은 여백으로 바뀝니다. */
:root {
  --sunset-background: 210 40% 96%;
  --sunset-foreground: 222 35% 16%;
  --sunset-card: 0 0% 100%;
  --sunset-card-foreground: 222 35% 16%;
  --sunset-popover: 0 0% 100%;
  --sunset-popover-foreground: 222 35% 16%;
  --sunset-primary: 205 85% 38%;
  --sunset-primary-foreground: 0 0% 100%;
  --sunset-secondary: 199 70% 93%;
  --sunset-secondary-foreground: 205 60% 24%;
  --sunset-muted: 210 35% 93%;
  --sunset-muted-foreground: 215 18% 42%;
  --sunset-accent: 174 55% 90%;
  --sunset-accent-foreground: 180 55% 22%;
  --sunset-destructive: 4 65% 44%;
  --sunset-destructive-foreground: 0 0% 100%;
  --sunset-border: 210 30% 88%;
  --sunset-input: 210 25% 78%;
  --sunset-ring: 199 89% 40%;
  --sunset-radius: 1.25rem;
  --sunset-ink: 222 45% 18%;
  --sunset-amber: 199 89% 42%;
  --sunset-coral: 174 72% 38%;
  --sunset-paper: 210 45% 97%;
  --sunset-shadow: 210 40% 30%;
  --sunset-article-link: 205 85% 36%;
  --sunset-article-accent: 174 72% 32%;
  --sunset-article-ink: 222 45% 16%;
  --sunset-content-width: 1180px;
  --sunset-article-width: 880px;
}
body { background: hsl(var(--sunset-background)); color: hsl(var(--sunset-foreground)); letter-spacing: -0.01em; }
::selection { background: hsl(var(--sunset-accent)); color: hsl(var(--sunset-accent-foreground)); }
:focus-visible { outline: 3px solid hsl(var(--sunset-ring)); outline-offset: 3px; }
.sunset-region-header { background: hsl(var(--sunset-card) / 0.94); border-bottom: 1px solid hsl(var(--sunset-border)); box-shadow: 0 12px 32px -24px hsl(var(--sunset-shadow) / 0.35); }
.sunset-region-header a { color: hsl(var(--sunset-foreground)); }
.sunset-region-header input { background: hsl(var(--sunset-muted)); border: 1px solid transparent; border-radius: 999px; padding: 0.6rem 1.1rem; color: hsl(var(--sunset-foreground)); }
.sunset-region-gnb { gap: 0.35rem; padding-block: 0.6rem; }
.sunset-region-gnb a { padding: 0.55rem 1.1rem; border-radius: 999px; font-weight: 700; color: hsl(var(--sunset-muted-foreground)); }
.sunset-region-gnb a:hover { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-secondary-foreground)); }
.sunset-region-gnb a[aria-current] { background: linear-gradient(90deg, hsl(174 72% 30%), hsl(var(--sunset-primary))); color: hsl(0 0% 100%); box-shadow: 0 10px 20px -12px hsl(var(--sunset-primary) / 0.7); }
.sunset-region-lnb { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-radius: 1.25rem; box-shadow: 0 28px 56px -28px hsl(var(--sunset-shadow) / 0.4); padding: 0.75rem; }
.sunset-region-lnb a { display: block; padding: 0.6rem 0.9rem; border-radius: 999px; color: hsl(var(--sunset-foreground)); }
.sunset-region-lnb a:hover { background: hsl(var(--sunset-accent)); color: hsl(var(--sunset-accent-foreground)); }
.sunset-region-main { background: transparent; }
.sunset-region-banner { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-ink)); border-radius: 1.5rem; box-shadow: 0 18px 36px -26px hsl(var(--sunset-shadow) / 0.45); padding: 1rem 1.5rem; font-weight: 700; }
.sunset-region-hero { background: linear-gradient(122deg, hsl(174 72% 28%) 0%, hsl(var(--sunset-primary)) 62%, hsl(221 83% 48%) 100%); color: hsl(0 0% 100%); border-radius: 2rem; padding: 3.5rem; box-shadow: 0 36px 64px -36px hsl(var(--sunset-primary) / 0.65); }
.sunset-region-hero h1 { color: hsl(0 0% 100%); font-size: clamp(2.2rem, 5vw, 3.6rem); font-weight: 800; line-height: 1.12; letter-spacing: -0.03em; }
.sunset-region-hero h2, .sunset-region-hero h3 { color: hsl(0 0% 100%); }
.sunset-region-hero p, .sunset-region-hero li { color: hsl(199 90% 95%); font-size: 1.05rem; line-height: 1.7; }
.sunset-region-hero a { display: inline-flex; align-items: center; background: hsl(0 0% 100%); color: hsl(205 85% 30%); border-radius: 999px; padding: 0.85rem 1.7rem; font-weight: 800; text-decoration: none; box-shadow: 0 14px 28px -16px hsl(222 45% 18% / 0.55); }
.sunset-region-hero aside { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-card-foreground)); border-radius: 1.5rem; padding: 1.5rem; box-shadow: 0 24px 44px -26px hsl(222 45% 18% / 0.5); }
.sunset-region-hero aside :is(h2, h3, p, li, span, strong) { color: hsl(var(--sunset-card-foreground)); }
.sunset-region-hero aside a { background: transparent; color: hsl(var(--sunset-primary)); padding: 0; font-weight: 700; box-shadow: none; }
.sunset-region-breadcrumb { font-size: 0.85rem; color: hsl(var(--sunset-muted-foreground)); }
.sunset-region-breadcrumb a { background: hsl(var(--sunset-card)); border-radius: 999px; padding: 0.3rem 0.85rem; color: hsl(var(--sunset-muted-foreground)); box-shadow: 0 8px 18px -14px hsl(var(--sunset-shadow) / 0.5); }
.sunset-region-breadcrumb [aria-current] { color: hsl(var(--sunset-primary)); font-weight: 800; }
.sunset-region-article { background: hsl(var(--sunset-card)); border-radius: 2rem; box-shadow: 0 28px 56px -38px hsl(var(--sunset-shadow) / 0.45); padding: 2.5rem; }
.sunset-region-article h1 { color: hsl(var(--sunset-article-ink)); font-weight: 800; letter-spacing: -0.03em; }
.sunset-region-article h2 { color: hsl(var(--sunset-article-ink)); letter-spacing: -0.02em; }
.sunset-region-article a { color: hsl(var(--sunset-article-link)); font-weight: 600; text-decoration-color: hsl(var(--sunset-coral)); text-decoration-thickness: 2px; text-underline-offset: 3px; }
.sunset-region-popup { background: hsl(var(--sunset-popover)); color: hsl(var(--sunset-popover-foreground)); border: 0; border-radius: 1.75rem; box-shadow: 0 40px 72px -32px hsl(var(--sunset-shadow) / 0.5); padding: 2rem; }
.sunset-region-popup h2 { color: hsl(var(--sunset-ink)); }
.sunset-region-footer { background: hsl(var(--sunset-ink)); color: hsl(210 40% 85%); border-radius: 2rem 2rem 0 0; margin-top: 2.5rem; }
.sunset-region-footer :is(a, p, span, li) { color: hsl(210 40% 85%); }
.sunset-region-footer a:hover { color: hsl(0 0% 100%); }
.sunset-block-heading { color: hsl(var(--sunset-ink)); font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; }
.sunset-block-rich-text { line-height: 1.85; }
.sunset-block-rich-text strong { color: hsl(var(--sunset-ink)); }
.sunset-block-card { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-card-foreground)); border: 0; border-radius: 1.5rem; box-shadow: 0 22px 44px -28px hsl(var(--sunset-shadow) / 0.45); padding: 1.75rem; transition: transform 0.18s ease, box-shadow 0.18s ease; }
.sunset-block-card:hover { transform: translateY(-3px); box-shadow: 0 30px 52px -30px hsl(var(--sunset-shadow) / 0.5); }
.sunset-block-card h3 { color: hsl(var(--sunset-ink)); font-size: 1.15rem; font-weight: 800; }
.sunset-block-card p { color: hsl(var(--sunset-muted-foreground)); line-height: 1.65; }
.sunset-block-card a { display: inline-flex; background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-secondary-foreground)); border-radius: 999px; padding: 0.45rem 1rem; font-weight: 800; text-decoration: none; }
.sunset-block-quick-links { background: hsl(var(--sunset-card)); border-radius: 2rem; box-shadow: 0 28px 56px -38px hsl(var(--sunset-shadow) / 0.45); padding: 1.5rem; }
.sunset-block-quick-links :is(ul, ol) { list-style: none; margin: 0; padding: 0; }
.sunset-block-quick-links li { min-width: 0; }
.sunset-block-quick-links :is(h3, h4), .sunset-block-stats :is(h3, h4), .sunset-block-notice-list :is(h3, h4) { color: hsl(var(--sunset-ink)); font-weight: 800; }
.sunset-block-quick-links a, .sunset-block-quick-links li > div { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.35rem; min-height: 5.5rem; height: 100%; padding: 1rem 0.5rem; background: hsl(var(--sunset-accent)); color: hsl(var(--sunset-ink)); border-radius: 1.25rem; font-weight: 800; text-align: center; text-decoration: none; transition: transform 0.18s ease, background 0.18s ease, color 0.18s ease; }
.sunset-block-quick-links a:hover { background: linear-gradient(135deg, hsl(174 72% 30%), hsl(var(--sunset-primary))); color: hsl(0 0% 100%); transform: translateY(-2px); }
.sunset-block-quick-links :is(a, li > div) :is(span, strong, small) { color: inherit; }
.sunset-block-stats { background: hsl(var(--sunset-card)); border-radius: 2rem; box-shadow: 0 28px 56px -38px hsl(var(--sunset-shadow) / 0.45); padding: 1.75rem; }
.sunset-block-stats :is(ul, ol, dl) { list-style: none; margin: 0; padding: 0; }
.sunset-block-stats li { background: hsl(var(--sunset-muted)); border: 0; border-radius: 1.25rem; padding: 1.1rem 1.25rem; min-width: 0; }
.sunset-block-stats li > span, .sunset-block-stats :is(small, dt) { color: hsl(var(--sunset-muted-foreground)); font-size: 0.85rem; font-weight: 600; }
.sunset-block-stats li > span:nth-of-type(2), .sunset-block-stats :is(strong, b, dd) { display: block; margin: 0.2rem 0; color: hsl(var(--sunset-primary)); background: linear-gradient(90deg, hsl(174 72% 28%), hsl(var(--sunset-primary))); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; font-size: 2.2rem; font-weight: 800; line-height: 1.15; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.sunset-block-notice-list { background: hsl(var(--sunset-card)); border-radius: 2rem; box-shadow: 0 28px 56px -38px hsl(var(--sunset-shadow) / 0.45); padding: 0.75rem 1.5rem; }
.sunset-block-notice-list :is(ul, ol) { list-style: none; margin: 0; padding: 0; }
.sunset-block-notice-list li { border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-block-notice-list li:last-child { border-bottom: 0; }
.sunset-block-notice-list a, .sunset-block-notice-list li > div { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1rem 0.5rem; border-radius: 1rem; color: hsl(var(--sunset-foreground)); font-weight: 600; text-decoration: none; }
.sunset-block-notice-list a:hover { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); }
.sunset-block-notice-list :is(time, small) { background: hsl(var(--sunset-muted)); color: hsl(var(--sunset-muted-foreground)); border-radius: 999px; padding: 0.15rem 0.65rem; font-size: 0.78rem; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.sunset-block-table { background: hsl(var(--sunset-card)); border: 0; border-radius: 1.5rem; box-shadow: 0 28px 56px -40px hsl(var(--sunset-shadow) / 0.45); overflow: hidden; }
.sunset-block-table table { border-collapse: collapse; font-variant-numeric: tabular-nums; }
.sunset-block-table th { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-secondary-foreground)); padding: 0.9rem 1.25rem; font-size: 0.82rem; font-weight: 800; letter-spacing: 0.04em; text-align: right; white-space: nowrap; }
.sunset-block-table th:first-child { text-align: left; }
.sunset-block-table td { padding: 1rem 1.25rem; text-align: right; border-top: 1px solid hsl(var(--sunset-border)); }
.sunset-block-table td:first-child { text-align: left; font-weight: 700; color: hsl(var(--sunset-ink)); }
.sunset-block-table tr:nth-child(even) td { background: hsl(210 45% 98%); }
.sunset-block-table tbody tr:hover td { background: hsl(var(--sunset-accent)); }
.sunset-block-tabs [role="tablist"] { display: flex; gap: 0.25rem; width: fit-content; max-width: 100%; overflow-x: auto; background: hsl(var(--sunset-card)); border-radius: 999px; box-shadow: 0 18px 36px -26px hsl(var(--sunset-shadow) / 0.45); padding: 0.35rem; }
.sunset-block-tabs [role="tab"] { padding: 0.6rem 1.3rem; border: 0; border-radius: 999px; background: transparent; color: hsl(var(--sunset-muted-foreground)); font-weight: 800; white-space: nowrap; cursor: pointer; }
.sunset-block-tabs [role="tab"][aria-selected="true"] { background: linear-gradient(90deg, hsl(174 72% 30%), hsl(var(--sunset-primary))); color: hsl(0 0% 100%); box-shadow: 0 10px 20px -12px hsl(var(--sunset-primary) / 0.7); }
.sunset-block-tabs [role="tabpanel"] { padding-top: 1.5rem; }
.sunset-block-accordion { background: hsl(var(--sunset-card)); border-radius: 1.5rem; box-shadow: 0 28px 56px -40px hsl(var(--sunset-shadow) / 0.45); padding-inline: 1.5rem; }
.sunset-block-accordion details { border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-block-accordion details:last-child { border-bottom: 0; }
.sunset-block-accordion summary { padding-block: 1.15rem; color: hsl(var(--sunset-ink)); font-weight: 800; cursor: pointer; }
.sunset-block-accordion details[open] summary { color: hsl(var(--sunset-primary)); }
.sunset-block-cta { background: linear-gradient(122deg, hsl(174 72% 28%), hsl(var(--sunset-primary))); color: hsl(0 0% 100%); border-radius: 2rem; padding: 2.75rem; box-shadow: 0 36px 64px -38px hsl(var(--sunset-primary) / 0.65); }
.sunset-block-cta h3 { color: hsl(0 0% 100%); font-size: 1.6rem; font-weight: 800; letter-spacing: -0.02em; }
.sunset-block-cta p { color: hsl(199 90% 95%); line-height: 1.7; }
.sunset-block-cta a, .sunset-block-cta button { display: inline-flex; align-items: center; background: hsl(0 0% 100%); color: hsl(205 85% 30%); border: 0; border-radius: 999px; padding: 0.85rem 1.8rem; font-weight: 800; text-decoration: none; cursor: pointer; box-shadow: 0 14px 28px -16px hsl(222 45% 18% / 0.55); }
.sunset-block-quote { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-ink)); border: 0; border-radius: 1.5rem; box-shadow: 0 28px 56px -40px hsl(var(--sunset-shadow) / 0.45); padding: 1.75rem 2rem; font-size: 1.3rem; font-weight: 700; line-height: 1.55; }
.sunset-block-quote figcaption { color: hsl(var(--sunset-muted-foreground)); font-size: 0.9rem; font-weight: 600; }
.sunset-block-list { line-height: 1.7; }
.sunset-block-list li { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-radius: 1rem; padding: 0.9rem 1.1rem; margin-bottom: 0.6rem; }
.sunset-block-list li::marker { color: hsl(var(--sunset-coral)); font-weight: 800; }
.sunset-block-image img, .sunset-block-gallery img { border-radius: 1.5rem; box-shadow: 0 24px 44px -30px hsl(var(--sunset-shadow) / 0.5); }
.sunset-block-divider { border: 0; width: 4.5rem; height: 6px; margin-inline: auto; border-radius: 999px; background: linear-gradient(90deg, hsl(174 72% 30%), hsl(var(--sunset-primary))); }
.sunset-block-code { background: hsl(var(--sunset-ink)); color: hsl(199 85% 90%); border-radius: 1.25rem; padding: 1.25rem 1.5rem; font-size: 0.85rem; overflow-x: auto; }
.sunset-block-file-download { background: hsl(var(--sunset-secondary)); border-radius: 1.25rem; padding: 1rem 1.25rem; }
.sunset-block-file-download a { display: inline-flex; background: hsl(var(--sunset-card)); color: hsl(var(--sunset-primary)); border-radius: 999px; padding: 0.45rem 1rem; font-weight: 800; text-decoration: none; }
.sunset-block-banner { background: linear-gradient(122deg, hsl(174 72% 28%), hsl(var(--sunset-primary))); color: hsl(0 0% 100%); border-radius: 2rem; padding: 2rem; }
.sunset-block-banner a { display: inline-flex; background: hsl(0 0% 100%); color: hsl(205 85% 30%); border-radius: 999px; padding: 0.55rem 1.2rem; font-weight: 800; text-decoration: none; }
.sunset-block-layout-row { gap: 1.5rem; }
.sunset-block-layout-row > * { min-width: 0; }
.sunset-screen-home .sunset-block-card { height: 100%; }
.sunset-screen-not-found a, .sunset-screen-error a { background: linear-gradient(90deg, hsl(174 72% 30%), hsl(var(--sunset-primary))); color: hsl(0 0% 100%); border-radius: 999px; padding: 0.8rem 1.7rem; font-weight: 800; }
@media (max-width: 640px) {
  .sunset-region-hero { border-radius: 1.5rem; padding: 2rem 1.5rem; }
  .sunset-region-hero h1 { font-size: 2rem; }
  .sunset-region-article { border-radius: 1.5rem; padding: 1.5rem; }
  .sunset-region-footer { border-radius: 1.5rem 1.5rem 0 0; }
  .sunset-block-heading { font-size: 1.3rem; }
  .sunset-block-card { border-radius: 1.25rem; padding: 1.25rem; }
  .sunset-block-quick-links { border-radius: 1.5rem; padding: 1rem; }
  .sunset-block-quick-links a { min-height: 4.5rem; border-radius: 1rem; }
  .sunset-block-stats { border-radius: 1.5rem; padding: 1.25rem; }
  .sunset-block-stats li > span:nth-of-type(2), .sunset-block-stats :is(strong, b, dd) { font-size: 1.7rem; }
  .sunset-block-notice-list { border-radius: 1.5rem; padding-inline: 1rem; }
  .sunset-block-table th, .sunset-block-table td { padding: 0.75rem 0.85rem; }
  .sunset-block-tabs [role="tab"] { padding: 0.55rem 1rem; }
  .sunset-block-cta { border-radius: 1.5rem; padding: 1.75rem; }
}
$css$)
) AS v(name, description, css_body)
WHERE NOT EXISTS (
        SELECT 1 FROM cms_css_theme t WHERE t.name = v.name
    );

-- 샘플 테마의 첫 버전 이력을 함께 남긴다(이미 있으면 건너뜀).
-- 이름이 겹쳐 건너뛴 사용자 테마에는 이력을 남기지 않도록 출처로 거른다.
INSERT INTO cms_css_theme_version (theme_id, version, css_body, content_hash, note)
SELECT t.id, t.version, t.css_body, t.content_hash, '샘플 테마 등록'
FROM cms_css_theme t
WHERE t.source = 'SAMPLE'
  AND t.created_by IS NULL
  AND t.name IN ('프리미엄 금융 포털형', '디지털 뱅킹형')
ON CONFLICT (theme_id, version) DO NOTHING;
