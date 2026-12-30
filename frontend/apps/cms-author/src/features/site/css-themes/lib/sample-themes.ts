/**
 * 내장 샘플 테마 5종. 백엔드 시드(V4__css_theme.sql)와 이름·CSS 본문이
 * 글자까지 같아야 하며 CI 키 검사(scripts/check-css-theme-keys.mjs)가
 * 대조한다. 같은 HTML이 토큰·영역·블록·화면 키만으로 완전히 다르게
 * 보이도록(CSS Zen Garden 방식) 레이아웃·색·타이포를 크게 바꾼다.
 */
export type SampleCssTheme = Readonly<{
  code: string;
  name: string;
  description: string;
  cssText: string;
}>;

export const SAMPLE_CSS_THEME_NAMES: readonly string[] = [
  '기본',
  '딥 네이비 기업형',
  '웜 페이퍼 매거진형',
  '모노크롬 미니멀형',
  '하이 콘트라스트 접근성형',
];

export const SAMPLE_CSS_THEMES: readonly SampleCssTheme[] = [
  {
    code: 'default',
    name: '기본',
    description:
      '흰 배경·잉크·앰버 1색의 기본 디자인입니다. 처음 시작점으로 쓰세요.',
    cssText: `/* SUNSET CMS 샘플 테마 — 기본
   흰 배경·잉크·앰버 1색. 토큰(--sunset-*)과 영역·블록·화면 키만 사용합니다. */
:root {
  --sunset-background: 0 0% 100%;
  --sunset-foreground: 222 38% 13%;
  --sunset-card: 0 0% 100%;
  --sunset-card-foreground: 222 38% 13%;
  --sunset-primary: 26 90% 37%;
  --sunset-primary-foreground: 0 0% 100%;
  --sunset-muted: 220 14% 96%;
  --sunset-muted-foreground: 220 10% 42%;
  --sunset-border: 220 13% 88%;
  --sunset-ring: 32 92% 45%;
  --sunset-radius: 0.5rem;
  --sunset-ink: 222 42% 11%;
  --sunset-amber: 36 96% 48%;
  --sunset-paper: 0 0% 100%;
  --sunset-article-link: 26 90% 37%;
  --sunset-article-accent: 36 96% 48%;
  --sunset-article-ink: 222 42% 11%;
  --sunset-content-width: 1240px;
  --sunset-article-width: 960px;
}
body { background: hsl(var(--sunset-background)); color: hsl(var(--sunset-foreground)); }
.sunset-region-header { background: hsl(var(--sunset-card)); border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-region-gnb a[aria-current] { box-shadow: inset 0 -2px 0 hsl(var(--sunset-amber)); }
.sunset-region-footer { background: hsl(var(--sunset-background)); border-top: 1px solid hsl(var(--sunset-border)); }
.sunset-region-hero h1 { letter-spacing: -0.03em; }
.sunset-block-card { border: 1px solid hsl(var(--sunset-border)); border-radius: var(--sunset-radius); }
.sunset-block-quote { border-left: 3px solid hsl(var(--sunset-amber)); padding-left: 1rem; }
.sunset-block-cta a, .sunset-block-cta button { border-radius: 999px; }
.sunset-region-article h1, .sunset-region-article h2 { color: hsl(var(--sunset-article-ink)); }
`,
  },
  {
    code: 'deep-navy-corporate',
    name: '딥 네이비 기업형',
    description:
      '짙은 네이비 헤더·각진 모서리·대문자 메뉴의 기업형 디자인입니다.',
    cssText: `/* SUNSET CMS 샘플 테마 — 딥 네이비 기업형
   같은 HTML이 네이비 골격·각진 카드·표 중심 레이아웃으로 바뀝니다. */
:root {
  --sunset-background: 214 32% 96%;
  --sunset-foreground: 222 47% 12%;
  --sunset-card: 0 0% 100%;
  --sunset-card-foreground: 222 47% 12%;
  --sunset-primary: 221 83% 42%;
  --sunset-primary-foreground: 0 0% 100%;
  --sunset-secondary: 214 32% 90%;
  --sunset-secondary-foreground: 222 47% 16%;
  --sunset-muted: 214 28% 92%;
  --sunset-muted-foreground: 215 20% 38%;
  --sunset-accent: 214 80% 92%;
  --sunset-accent-foreground: 224 64% 28%;
  --sunset-border: 214 24% 80%;
  --sunset-input: 214 20% 70%;
  --sunset-ring: 221 83% 50%;
  --sunset-radius: 0rem;
  --sunset-ink: 222 55% 10%;
  --sunset-amber: 199 89% 48%;
  --sunset-coral: 221 83% 53%;
  --sunset-paper: 210 40% 95%;
  --sunset-shadow: 222 47% 12%;
  --sunset-article-link: 221 83% 42%;
  --sunset-article-accent: 199 89% 42%;
  --sunset-article-ink: 222 55% 12%;
  --sunset-content-width: 1280px;
  --sunset-article-width: 1080px;
}
body { background: hsl(var(--sunset-background)); color: hsl(var(--sunset-foreground)); }
.sunset-region-header { background: hsl(var(--sunset-ink)); color: hsl(0 0% 100%); border-bottom: 4px solid hsl(var(--sunset-amber)); }
.sunset-region-header a, .sunset-region-header button, .sunset-region-header span { color: hsl(0 0% 100%); }
.sunset-region-gnb { background: hsl(var(--sunset-ink)); border-top: 1px solid hsl(var(--sunset-amber) / 0.45); text-transform: uppercase; letter-spacing: 0.06em; font-size: 0.85em; }
.sunset-region-gnb a { color: hsl(214 60% 88%); }
.sunset-region-gnb a[aria-current] { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); box-shadow: none; }
.sunset-region-lnb { background: hsl(var(--sunset-card)); border-top: 3px solid hsl(var(--sunset-primary)); }
.sunset-region-hero { background: linear-gradient(120deg, hsl(var(--sunset-ink)), hsl(var(--sunset-primary))); color: hsl(0 0% 100%); padding: 2.5rem; }
.sunset-region-hero h1, .sunset-region-hero p, .sunset-region-hero a { color: hsl(0 0% 100%); }
.sunset-region-main { background: hsl(var(--sunset-background)); }
.sunset-region-footer { background: hsl(var(--sunset-ink)); color: hsl(214 40% 82%); border-top: 4px solid hsl(var(--sunset-amber)); }
.sunset-region-footer a, .sunset-region-footer p, .sunset-region-footer span { color: hsl(214 40% 82%); }
.sunset-region-banner { border-radius: 0; }
.sunset-region-popup { border-radius: 0; border-top: 6px solid hsl(var(--sunset-primary)); }
.sunset-block-heading { text-transform: uppercase; letter-spacing: 0.04em; }
.sunset-block-card { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-top: 4px solid hsl(var(--sunset-primary)); border-radius: 0; box-shadow: 0 10px 24px -18px hsl(var(--sunset-shadow) / 0.55); padding: 1rem; }
.sunset-block-cta { background: hsl(var(--sunset-ink)); color: hsl(0 0% 100%); border-radius: 0; padding: 1.5rem; }
.sunset-block-cta a, .sunset-block-cta button { background: hsl(var(--sunset-amber)); color: hsl(var(--sunset-ink)); border-radius: 0; font-weight: 700; text-transform: uppercase; }
.sunset-block-quote { background: hsl(var(--sunset-accent)); border-left: 6px solid hsl(var(--sunset-primary)); padding: 1rem 1.25rem; font-weight: 600; }
.sunset-block-table table { border-collapse: collapse; }
.sunset-block-table th { background: hsl(var(--sunset-ink)); color: hsl(0 0% 100%); text-transform: uppercase; letter-spacing: 0.05em; }
.sunset-block-table tr:nth-child(even) td { background: hsl(var(--sunset-muted)); }
.sunset-block-accordion { border: 1px solid hsl(var(--sunset-border)); background: hsl(var(--sunset-card)); }
.sunset-block-tabs [role="tab"][aria-selected="true"] { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); }
.sunset-screen-home .sunset-block-card { min-height: 100%; }
.sunset-region-article h1 { text-transform: uppercase; letter-spacing: -0.01em; }
.sunset-region-article h2 { border-bottom: 3px solid hsl(var(--sunset-primary)); padding-bottom: 0.3em; }

.sunset-region-hero :is(h1, h2, p, li, span) { color: hsl(0 0% 100%); }
`,
  },
  {
    code: 'warm-paper-magazine',
    name: '웜 페이퍼 매거진형',
    description: '종이 배경·세리프 제목·좁은 본문의 매거진형 디자인입니다.',
    cssText: `/* SUNSET CMS 샘플 테마 — 웜 페이퍼 매거진형
   같은 HTML이 세리프 타이포와 좁은 기사 폭의 잡지 지면으로 바뀝니다. */
:root {
  --sunset-background: 40 38% 94%;
  --sunset-foreground: 28 24% 16%;
  --sunset-card: 42 45% 97%;
  --sunset-card-foreground: 28 24% 16%;
  --sunset-primary: 18 62% 34%;
  --sunset-primary-foreground: 42 45% 97%;
  --sunset-secondary: 38 30% 88%;
  --sunset-secondary-foreground: 28 24% 20%;
  --sunset-muted: 38 30% 90%;
  --sunset-muted-foreground: 30 14% 40%;
  --sunset-accent: 38 36% 87%;
  --sunset-accent-foreground: 24 40% 24%;
  --sunset-border: 34 24% 78%;
  --sunset-input: 34 20% 70%;
  --sunset-ring: 18 62% 40%;
  --sunset-radius: 0.125rem;
  --sunset-ink: 26 28% 14%;
  --sunset-amber: 32 84% 42%;
  --sunset-coral: 12 58% 44%;
  --sunset-paper: 40 42% 92%;
  --sunset-shadow: 28 30% 20%;
  --sunset-article-link: 18 62% 32%;
  --sunset-article-accent: 32 84% 38%;
  --sunset-article-ink: 26 28% 13%;
  --sunset-font-sans: Georgia, 'Noto Serif KR', 'Apple SD Gothic Neo', serif;
  --sunset-content-width: 1080px;
  --sunset-article-width: 720px;
}
body { background: hsl(var(--sunset-background)); color: hsl(var(--sunset-foreground)); font-family: var(--sunset-font-sans); }
.sunset-region-header { background: hsl(var(--sunset-paper)); border-bottom: 3px double hsl(var(--sunset-ink)); text-align: center; }
.sunset-region-header a { font-family: var(--sunset-font-sans); }
.sunset-region-gnb { justify-content: center; border-top: 1px solid hsl(var(--sunset-border)); border-bottom: 1px solid hsl(var(--sunset-border)); font-style: italic; }
.sunset-region-gnb a[aria-current] { color: hsl(var(--sunset-primary)); box-shadow: none; text-decoration: underline; text-underline-offset: 6px; }
.sunset-region-lnb { background: hsl(var(--sunset-card)); font-style: italic; }
.sunset-region-hero { text-align: center; padding: 3rem 1rem 2rem; border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-region-hero h1 { font-family: var(--sunset-font-sans); font-size: clamp(2.4rem, 6vw, 4.5rem); line-height: 1.05; font-weight: 500; }
.sunset-region-hero p { margin-inline: auto; font-style: italic; }
.sunset-region-main { background: hsl(var(--sunset-background)); }
.sunset-region-footer { background: hsl(var(--sunset-paper)); border-top: 3px double hsl(var(--sunset-ink)); text-align: center; font-style: italic; }
.sunset-region-banner { border: 1px solid hsl(var(--sunset-border)); background: hsl(var(--sunset-card)); }
.sunset-region-popup { background: hsl(var(--sunset-card)); border: 3px double hsl(var(--sunset-ink)); border-radius: 0; }
.sunset-block-heading { font-family: var(--sunset-font-sans); font-weight: 500; }
.sunset-block-rich-text { font-size: 1.08rem; line-height: 1.95; }
.sunset-block-card { background: transparent; border: 0; border-top: 2px solid hsl(var(--sunset-ink)); border-radius: 0; box-shadow: none; padding: 1rem 0.25rem; }
.sunset-block-quote { font-family: var(--sunset-font-sans); font-size: 1.6rem; line-height: 1.45; font-style: italic; text-align: center; border: 0; padding: 1.5rem 2rem; color: hsl(var(--sunset-primary)); }
.sunset-block-cta { background: hsl(var(--sunset-ink)); color: hsl(var(--sunset-paper)); text-align: center; padding: 2rem; border-radius: 0; }
.sunset-block-cta a, .sunset-block-cta button { background: transparent; color: hsl(var(--sunset-paper)); border: 1px solid hsl(var(--sunset-paper)); border-radius: 0; letter-spacing: 0.12em; text-transform: uppercase; }
.sunset-block-table th { font-family: var(--sunset-font-sans); border-bottom: 2px solid hsl(var(--sunset-ink)); background: transparent; }
.sunset-block-divider { border-top: 3px double hsl(var(--sunset-ink)); }
.sunset-block-image img, .sunset-block-gallery img { filter: sepia(0.25) contrast(0.96); border-radius: 0; }
.sunset-screen-article .sunset-region-article { margin-inline: auto; }
.sunset-region-article h1 { font-family: var(--sunset-font-sans); font-weight: 500; font-size: clamp(2.2rem, 5vw, 3.6rem); line-height: 1.12; text-align: center; }
.sunset-region-article h2 { font-family: var(--sunset-font-sans); font-style: italic; }
.sunset-region-breadcrumb { text-align: center; font-style: italic; }

.sunset-region-hero aside { text-align: left; }
`,
  },
  {
    code: 'monochrome-minimal',
    name: '모노크롬 미니멀형',
    description: '흑백·얇은 선·넓은 여백의 미니멀 디자인입니다.',
    cssText: `/* SUNSET CMS 샘플 테마 — 모노크롬 미니멀형
   같은 HTML이 흑백과 헤어라인, 넓은 여백만으로 정리됩니다. */
:root {
  --sunset-background: 0 0% 100%;
  --sunset-foreground: 0 0% 8%;
  --sunset-card: 0 0% 100%;
  --sunset-card-foreground: 0 0% 8%;
  --sunset-primary: 0 0% 8%;
  --sunset-primary-foreground: 0 0% 100%;
  --sunset-secondary: 0 0% 96%;
  --sunset-secondary-foreground: 0 0% 16%;
  --sunset-muted: 0 0% 97%;
  --sunset-muted-foreground: 0 0% 42%;
  --sunset-accent: 0 0% 94%;
  --sunset-accent-foreground: 0 0% 8%;
  --sunset-border: 0 0% 88%;
  --sunset-input: 0 0% 78%;
  --sunset-ring: 0 0% 8%;
  --sunset-radius: 0rem;
  --sunset-ink: 0 0% 8%;
  --sunset-amber: 0 0% 8%;
  --sunset-coral: 0 0% 32%;
  --sunset-paper: 0 0% 100%;
  --sunset-shadow: 0 0% 0%;
  --sunset-article-link: 0 0% 8%;
  --sunset-article-accent: 0 0% 42%;
  --sunset-article-ink: 0 0% 6%;
  --sunset-content-width: 1120px;
  --sunset-article-width: 760px;
}
body { background: hsl(var(--sunset-background)); color: hsl(var(--sunset-foreground)); letter-spacing: -0.02em; }
.sunset-region-header { background: hsl(var(--sunset-background)); border-bottom: 1px solid hsl(var(--sunset-foreground)); }
.sunset-region-gnb { font-size: 0.82em; letter-spacing: 0.14em; text-transform: uppercase; }
.sunset-region-gnb a { color: hsl(var(--sunset-muted-foreground)); }
.sunset-region-gnb a[aria-current] { color: hsl(var(--sunset-foreground)); box-shadow: inset 0 -1px 0 hsl(var(--sunset-foreground)); }
.sunset-region-lnb { background: hsl(var(--sunset-background)); border-bottom: 1px solid hsl(var(--sunset-border)); box-shadow: none; }
.sunset-region-hero { padding: 4.5rem 0 3rem; }
.sunset-region-hero h1 { font-weight: 300; font-size: clamp(2.6rem, 7vw, 5.5rem); letter-spacing: -0.05em; line-height: 1; }
.sunset-region-hero p { color: hsl(var(--sunset-muted-foreground)); max-width: 34rem; }
.sunset-region-footer { background: hsl(var(--sunset-background)); border-top: 1px solid hsl(var(--sunset-foreground)); font-size: 0.82em; letter-spacing: 0.08em; text-transform: uppercase; }
.sunset-region-banner { border: 1px solid hsl(var(--sunset-border)); border-radius: 0; box-shadow: none; }
.sunset-region-popup { border: 1px solid hsl(var(--sunset-foreground)); border-radius: 0; box-shadow: none; }
.sunset-block-heading { font-weight: 400; letter-spacing: -0.03em; }
.sunset-block-rich-text { line-height: 1.9; }
.sunset-block-card { background: transparent; border: 0; border-top: 1px solid hsl(var(--sunset-foreground)); border-radius: 0; box-shadow: none; padding: 1.25rem 0; }
.sunset-block-quote { border: 0; padding: 0; font-size: 1.5rem; font-weight: 300; line-height: 1.5; }
.sunset-block-cta { background: transparent; color: hsl(var(--sunset-foreground)); border-top: 1px solid hsl(var(--sunset-foreground)); border-bottom: 1px solid hsl(var(--sunset-foreground)); border-radius: 0; padding: 2rem 0; }
.sunset-block-cta a, .sunset-block-cta button { background: hsl(var(--sunset-foreground)); color: hsl(var(--sunset-background)); border-radius: 0; letter-spacing: 0.1em; text-transform: uppercase; }
.sunset-block-table th { background: transparent; border-bottom: 1px solid hsl(var(--sunset-foreground)); font-size: 0.78em; letter-spacing: 0.12em; text-transform: uppercase; }
.sunset-block-table td { border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-block-accordion { border-top: 1px solid hsl(var(--sunset-border)); }
.sunset-block-image img, .sunset-block-gallery img { filter: grayscale(1); border-radius: 0; }
.sunset-region-article h1 { font-weight: 300; letter-spacing: -0.04em; }
.sunset-region-article a { text-decoration: underline; text-underline-offset: 4px; }
`,
  },
  {
    code: 'high-contrast-accessible',
    name: '하이 콘트라스트 접근성형',
    description: '강한 대비·큰 글자·굵은 포커스의 접근성 디자인입니다.',
    cssText: `/* SUNSET CMS 샘플 테마 — 하이 콘트라스트 접근성형
   같은 HTML이 큰 글자·강한 대비·굵은 경계와 포커스로 바뀝니다. */
:root {
  --sunset-background: 0 0% 100%;
  --sunset-foreground: 0 0% 0%;
  --sunset-card: 0 0% 100%;
  --sunset-card-foreground: 0 0% 0%;
  --sunset-primary: 220 100% 28%;
  --sunset-primary-foreground: 0 0% 100%;
  --sunset-secondary: 54 100% 72%;
  --sunset-secondary-foreground: 0 0% 0%;
  --sunset-muted: 0 0% 94%;
  --sunset-muted-foreground: 0 0% 18%;
  --sunset-accent: 54 100% 82%;
  --sunset-accent-foreground: 0 0% 0%;
  --sunset-border: 0 0% 20%;
  --sunset-input: 0 0% 10%;
  --sunset-ring: 220 100% 35%;
  --sunset-radius: 0.25rem;
  --sunset-ink: 0 0% 0%;
  --sunset-amber: 54 100% 55%;
  --sunset-coral: 0 85% 38%;
  --sunset-paper: 0 0% 100%;
  --sunset-shadow: 0 0% 0%;
  --sunset-article-link: 220 100% 30%;
  --sunset-article-accent: 0 85% 34%;
  --sunset-article-ink: 0 0% 0%;
  --sunset-content-width: 1200px;
  --sunset-article-width: 820px;
}
body { background: hsl(var(--sunset-background)); color: hsl(var(--sunset-foreground)); font-size: 1.125rem; line-height: 1.75; }
a { color: hsl(var(--sunset-article-link)); text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 3px; }
:focus-visible { outline: 4px solid hsl(var(--sunset-ring)); outline-offset: 3px; }
.sunset-region-header { background: hsl(var(--sunset-background)); border-bottom: 3px solid hsl(var(--sunset-foreground)); }
.sunset-region-gnb a { color: hsl(var(--sunset-foreground)); font-weight: 700; min-height: 3rem; }
.sunset-region-gnb a[aria-current] { background: hsl(var(--sunset-amber)); color: hsl(0 0% 0%); box-shadow: inset 0 -4px 0 hsl(0 0% 0%); }
.sunset-region-lnb { background: hsl(var(--sunset-background)); border: 2px solid hsl(var(--sunset-foreground)); }
.sunset-region-hero { background: hsl(var(--sunset-amber)); color: hsl(0 0% 0%); padding: 2.5rem; border: 3px solid hsl(0 0% 0%); }
.sunset-region-hero h1, .sunset-region-hero p, .sunset-region-hero a { color: hsl(0 0% 0%); }
.sunset-region-footer { background: hsl(0 0% 0%); color: hsl(0 0% 100%); border-top: 6px solid hsl(var(--sunset-amber)); }
.sunset-region-footer a, .sunset-region-footer p, .sunset-region-footer span { color: hsl(0 0% 100%); }
.sunset-region-banner { border: 3px solid hsl(var(--sunset-foreground)); border-radius: 0; }
.sunset-region-popup { border: 4px solid hsl(var(--sunset-foreground)); border-radius: 0; box-shadow: 8px 8px 0 hsl(0 0% 0%); }
.sunset-block-heading { color: hsl(0 0% 0%); }
.sunset-block-rich-text { font-size: 1.125rem; line-height: 1.85; }
.sunset-block-card { background: hsl(var(--sunset-card)); border: 3px solid hsl(var(--sunset-foreground)); border-radius: 0; box-shadow: 6px 6px 0 hsl(var(--sunset-amber)); padding: 1.25rem; }
.sunset-block-quote { background: hsl(var(--sunset-accent)); border-left: 8px solid hsl(0 0% 0%); padding: 1rem 1.25rem; font-size: 1.25rem; font-weight: 700; }
.sunset-block-cta { background: hsl(0 0% 0%); color: hsl(0 0% 100%); border-radius: 0; padding: 1.75rem; }
.sunset-block-cta a, .sunset-block-cta button { background: hsl(var(--sunset-amber)); color: hsl(0 0% 0%); border: 3px solid hsl(0 0% 0%); border-radius: 0; font-weight: 800; min-height: 3.25rem; }
.sunset-block-table th { background: hsl(0 0% 0%); color: hsl(0 0% 100%); }
.sunset-block-table th, .sunset-block-table td { border: 2px solid hsl(0 0% 0%); padding: 0.8em; }
.sunset-block-accordion { border: 2px solid hsl(var(--sunset-foreground)); }
.sunset-block-tabs [role="tab"] { border: 2px solid hsl(var(--sunset-foreground)); font-weight: 700; }
.sunset-block-tabs [role="tab"][aria-selected="true"] { background: hsl(0 0% 0%); color: hsl(var(--sunset-amber)); }
.sunset-region-article h1 { font-size: clamp(2.4rem, 6vw, 4rem); line-height: 1.15; }
.sunset-region-article h2 { border-bottom: 4px solid hsl(0 0% 0%); padding-bottom: 0.25em; }
`,
  },
];
