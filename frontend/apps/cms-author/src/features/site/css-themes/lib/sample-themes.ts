/**
 * 내장 샘플 테마 7종. 백엔드 시드(V4·V8·V10 마이그레이션)와 이름·CSS 본문이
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
  '프리미엄 금융 포털형',
  '디지털 뱅킹형',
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
  {
    code: 'premium-finance-portal',
    name: '프리미엄 금융 포털형',
    description:
      '네이비 유틸리티·GNB와 메가메뉴, 히어로·최신 소식 패널, 빠른 메뉴 타일·지표 밴드·공지와 금리표까지 대형 금융 포털 골격을 재현한 디자인입니다.',
    cssText: `/* SUNSET CMS 샘플 테마 — 프리미엄 금융 포털형
   대형 금융 포털의 골격을 CSS만으로 재현합니다. 짙은 네이비 유틸리티 바와
   GNB, 흰 마스헤드와 통합검색, 히어로+최신 소식 패널, 빠른 메뉴 타일,
   지표 밴드, 촘촘한 공지·금리 표, 메가메뉴까지 같은 HTML이 포털이 됩니다. */
:root {
  --sunset-background: 0 0% 100%;
  --sunset-foreground: 222 38% 16%;
  --sunset-card: 0 0% 100%;
  --sunset-card-foreground: 222 38% 16%;
  --sunset-popover: 0 0% 100%;
  --sunset-popover-foreground: 222 38% 16%;
  --sunset-primary: 221 84% 36%;
  --sunset-primary-foreground: 0 0% 100%;
  --sunset-secondary: 214 52% 94%;
  --sunset-secondary-foreground: 224 55% 20%;
  --sunset-muted: 214 42% 96%;
  --sunset-muted-foreground: 218 16% 42%;
  --sunset-accent: 42 78% 93%;
  --sunset-accent-foreground: 36 62% 26%;
  --sunset-destructive: 4 68% 42%;
  --sunset-destructive-foreground: 0 0% 100%;
  --sunset-border: 214 30% 87%;
  --sunset-input: 214 24% 74%;
  --sunset-ring: 221 84% 44%;
  --sunset-radius: 0.375rem;
  --sunset-ink: 224 68% 13%;
  --sunset-ink-2: 224 62% 19%;
  --sunset-amber: 42 90% 48%;
  --sunset-coral: 221 84% 46%;
  --sunset-paper: 214 44% 97%;
  --sunset-shadow: 224 52% 16%;
  --sunset-article-link: 221 84% 35%;
  --sunset-article-accent: 36 86% 34%;
  --sunset-article-ink: 224 58% 13%;
  --sunset-font-sans: "Pretendard Variable", Pretendard, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif;
  --sunset-content-width: 1200px;
  --sunset-article-width: 1020px;
}
body { background: hsl(var(--sunset-paper)); color: hsl(var(--sunset-foreground)); font-size: 15px; letter-spacing: -0.01em; }
::selection { background: hsl(var(--sunset-amber)); color: hsl(var(--sunset-ink)); }
:focus-visible { outline: 3px solid hsl(var(--sunset-ring)); outline-offset: 2px; }
/* ── 헤더: 네이비 유틸리티 바 ─────────────────────────────── */
.sunset-region-header { background: hsl(var(--sunset-card)); box-shadow: 0 1px 0 hsl(var(--sunset-border)), 0 12px 28px -24px hsl(var(--sunset-shadow) / 0.45); }
.sunset-region-utility { background: hsl(var(--sunset-ink)); color: hsl(214 55% 86%); border-bottom: 0; font-size: 12px; }
.sunset-region-utility > div { height: 2.125rem; }
.sunset-region-utility nav { gap: 0; }
.sunset-region-utility a { min-height: 2.125rem; padding-inline: 0.8rem; color: hsl(214 55% 86%); font-weight: 500; }
.sunset-region-utility a:hover { color: hsl(0 0% 100%); background: hsl(0 0% 100% / 0.08); }
.sunset-region-utility a[aria-current] { color: hsl(var(--sunset-amber)); font-weight: 700; }
.sunset-region-utility nav > span { background: hsl(0 0% 100% / 0.22); }
.sunset-region-utility button { color: hsl(214 55% 86%); }
.sunset-region-utility button[aria-pressed="true"], .sunset-region-utility button[aria-current] { background: hsl(var(--sunset-amber)); color: hsl(var(--sunset-ink)); }
/* ── 헤더: 마스헤드(로고·통합검색) ────────────────────────── */
.sunset-region-masthead { padding-block: 1rem; }
.sunset-region-masthead > a:first-child span span { color: hsl(var(--sunset-ink)); font-size: 1.55rem; font-weight: 800; letter-spacing: -0.03em; }
.sunset-region-masthead form label { height: 2.875rem; border: 2px solid hsl(var(--sunset-primary)); border-radius: 999px; background: hsl(var(--sunset-card)); overflow: hidden; }
.sunset-region-masthead form input { width: 17rem; padding-inline: 1.15rem; font-size: 0.9rem; color: hsl(var(--sunset-foreground)); background: transparent; border: 0; }
.sunset-region-masthead form input::placeholder { color: hsl(var(--sunset-muted-foreground)); }
.sunset-region-masthead form button { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); padding-inline: 1.35rem; font-weight: 700; }
.sunset-region-masthead form button:hover { background: hsl(var(--sunset-ink)); color: hsl(0 0% 100%); }
/* ── GNB: 네이비 메뉴 바 ──────────────────────────────────── */
.sunset-region-header > div:last-child { background: hsl(var(--sunset-ink)); border-block: 0; }
.sunset-region-gnb { font-size: 1rem; }
.sunset-region-gnb > span > a { height: 3.25rem; padding-inline: 1.35rem; color: hsl(214 60% 90%); font-weight: 700; letter-spacing: -0.01em; }
.sunset-region-gnb > span > a:hover { background: hsl(0 0% 100% / 0.1); color: hsl(0 0% 100%); }
.sunset-region-gnb > span > a[aria-current] { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); box-shadow: inset 0 -3px 0 hsl(var(--sunset-amber)); }
.sunset-region-gnb > span > a span { color: hsl(var(--sunset-amber)); }
.sunset-region-gnb > span:last-child > a { color: hsl(var(--sunset-amber)); }
/* ── 메가메뉴: 전체 메뉴 패널 ─────────────────────────────── */
.sunset-region-megamenu { background: hsl(var(--sunset-card)); border-bottom: 3px solid hsl(var(--sunset-amber)); box-shadow: 0 36px 56px -32px hsl(var(--sunset-shadow) / 0.5); }
.sunset-region-megamenu > div { padding-block: 1.75rem 2rem; }
.sunset-region-megamenu > div > a { min-height: 2.5rem; color: hsl(var(--sunset-ink)); font-size: 1.25rem; font-weight: 800; border-bottom: 2px solid hsl(var(--sunset-ink)); padding-bottom: 0.5rem; }
.sunset-region-megamenu > div > ul { margin-top: 1.25rem; gap: 0; }
.sunset-region-megamenu > div > ul > li { border-left: 1px solid hsl(var(--sunset-border)); padding: 0.25rem 1.25rem 0.75rem; }
.sunset-region-megamenu > div > ul > li:first-child { border-left: 0; padding-left: 0; }
.sunset-region-megamenu > div > ul > li > a { min-height: 2.25rem; color: hsl(var(--sunset-ink)); font-size: 0.98rem; font-weight: 800; }
.sunset-region-megamenu > div > ul > li > a:hover { color: hsl(var(--sunset-primary)); text-decoration: none; }
.sunset-region-megamenu li li a { min-height: 1.9rem; padding-inline: 0.35rem; margin-inline: -0.35rem; border-radius: 0.25rem; color: hsl(var(--sunset-muted-foreground)); font-size: 0.88rem; }
.sunset-region-megamenu li li a:hover { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); font-weight: 700; }
.sunset-region-megamenu a[aria-current] { color: hsl(var(--sunset-primary)); font-weight: 800; }
.sunset-region-lnb { font-size: 0.9rem; }
.sunset-region-header .sunset-region-lnb a { color: hsl(var(--sunset-foreground)); }
/* ── 본문 골격 ────────────────────────────────────────────── */
.sunset-region-main { background: hsl(var(--sunset-paper)); }
.sunset-region-main > div { padding-top: 1.5rem; padding-bottom: 3.5rem; }
.sunset-screen-home, .sunset-screen-landing, .sunset-screen-section-hub { display: flex; flex-direction: column; gap: 2.25rem; }
.sunset-screen-home > *, .sunset-screen-landing > *, .sunset-screen-section-hub > * { margin-top: 0 !important; }
.sunset-region-banner { background: hsl(var(--sunset-accent)); color: hsl(var(--sunset-accent-foreground)); border-left: 5px solid hsl(var(--sunset-amber)); border-radius: var(--sunset-radius); padding: 0.85rem 1.1rem; font-weight: 700; }
/* ── 히어로: 금융 메인 배너 + 최신 소식 패널 ──────────────── */
.sunset-region-hero { position: relative; overflow: hidden; background: radial-gradient(38rem 22rem at 88% -30%, hsl(221 84% 52% / 0.55), transparent 62%), radial-gradient(26rem 18rem at -8% 115%, hsl(42 90% 48% / 0.28), transparent 60%), linear-gradient(112deg, hsl(var(--sunset-ink)) 0%, hsl(var(--sunset-ink-2)) 52%, hsl(var(--sunset-primary)) 118%); color: hsl(0 0% 100%); border-radius: 0.5rem; border-bottom: 4px solid hsl(var(--sunset-amber)); padding: 2.1rem 2.5rem; box-shadow: 0 28px 52px -34px hsl(var(--sunset-shadow) / 0.6); }
.sunset-region-hero > div { gap: 2.75rem; }
.sunset-region-hero p:first-child { color: hsl(var(--sunset-amber)); font-size: 0.78rem; font-weight: 800; letter-spacing: 0.18em; }
.sunset-region-hero h1 { margin-top: 0.65rem; color: hsl(0 0% 100%); font-size: clamp(2.15rem, 3.8vw, 3rem); font-weight: 800; line-height: 1.08; letter-spacing: -0.035em; }
.sunset-region-hero h2, .sunset-region-hero h3 { color: hsl(0 0% 100%); }
.sunset-region-hero div > p:nth-of-type(2) { margin-top: 1rem; max-width: 34rem; color: hsl(0 0% 100%); font-size: 1.32rem; font-weight: 700; line-height: 1.45; letter-spacing: -0.02em; }
.sunset-region-hero div > p:nth-of-type(3) { margin-top: 0.7rem; max-width: 32rem; color: hsl(214 75% 89%); font-size: 0.96rem; line-height: 1.65; }
.sunset-region-hero p, .sunset-region-hero li { color: hsl(214 75% 90%); }
.sunset-region-hero div > div { margin-top: 1.6rem; gap: 0.75rem; }
.sunset-region-hero a { display: inline-flex; align-items: center; justify-content: center; min-height: 3rem; background: hsl(var(--sunset-amber)); color: hsl(var(--sunset-ink)); border-radius: var(--sunset-radius); padding: 0.7rem 1.6rem; font-weight: 800; text-decoration: none; }
.sunset-region-hero a:hover { background: hsl(42 95% 58%); }
.sunset-region-hero div > div > a + a { background: hsl(0 0% 100% / 0.1); color: hsl(0 0% 100%); border: 1px solid hsl(0 0% 100% / 0.55); text-decoration: none; }
.sunset-region-hero div > div > a + a:hover { background: hsl(0 0% 100% / 0.2); color: hsl(0 0% 100%); }
.sunset-region-hero > div > div > ul { margin-top: 1.55rem; border-top: 1px solid hsl(0 0% 100% / 0.25); padding-top: 1rem; gap: 0.5rem 1.75rem; font-size: 0.85rem; }
.sunset-region-hero > div > div > ul li::before { content: "✓ "; color: hsl(var(--sunset-amber)); font-weight: 800; }
.sunset-region-notice-panel { align-self: stretch; display: flex; flex-direction: column; background: hsl(var(--sunset-card)); color: hsl(var(--sunset-card-foreground)); border-radius: 0.5rem; padding: 1.35rem 1.5rem; box-shadow: 0 22px 40px -24px hsl(224 68% 8% / 0.65); }
.sunset-region-hero aside { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-card-foreground)); border-radius: 0.5rem; padding: 1.35rem 1.5rem; }
.sunset-region-notice-panel > div:first-of-type { border-bottom: 2px solid hsl(var(--sunset-ink)); padding-bottom: 0.65rem; }
.sunset-region-notice-panel h2 { color: hsl(var(--sunset-ink)); font-size: 1.05rem; font-weight: 800; }
.sunset-region-notice-panel > div:first-of-type a { min-height: 1.75rem; background: transparent; color: hsl(var(--sunset-primary)); padding: 0; font-size: 0.83rem; font-weight: 700; }
.sunset-region-notice-panel li { border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-region-notice-panel li a { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; min-height: 2.9rem; padding: 0.72rem 0.15rem; background: transparent; color: hsl(var(--sunset-foreground)); border-radius: 0; font-size: 0.92rem; font-weight: 600; }
.sunset-region-notice-panel li a:hover { background: hsl(var(--sunset-accent)); color: hsl(var(--sunset-primary)); }
.sunset-region-notice-panel li a span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sunset-region-notice-panel li a span:last-child { flex-shrink: 0; margin-top: 0; color: hsl(var(--sunset-muted-foreground)); font-size: 0.78rem; font-weight: 500; font-variant-numeric: tabular-nums; white-space: nowrap; }
.sunset-region-notice-panel > a:last-child { min-height: 2.25rem; margin-top: 0.85rem; background: transparent; color: hsl(var(--sunset-primary)); border: 1px solid hsl(var(--sunset-primary)); border-radius: var(--sunset-radius); padding: 0.45rem 1rem; font-size: 0.85rem; }
.sunset-region-notice-panel > a:last-child:hover { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); }
.sunset-region-notice-panel > a:last-child { margin-top: auto; }
.sunset-region-notice-panel ul { margin-bottom: 1rem; }
/* ── 섹션 제목 ────────────────────────────────────────────── */
.sunset-region-section-header { align-items: center; border-bottom: 2px solid hsl(var(--sunset-ink)); padding-bottom: 0.8rem; margin-bottom: 1.15rem; }
.sunset-region-section-header h2 { color: hsl(var(--sunset-ink)); font-size: 1.45rem; font-weight: 800; letter-spacing: -0.025em; }
.sunset-region-section-header h2::before { content: ""; display: inline-block; width: 0.32rem; height: 1.15rem; margin-right: 0.6rem; background: hsl(var(--sunset-amber)); vertical-align: -0.12rem; }
.sunset-region-section-header p { margin-top: 0.3rem; font-size: 0.88rem; }
.sunset-region-section-header > a { min-height: 2.25rem; border: 1px solid hsl(var(--sunset-input)); border-radius: var(--sunset-radius); padding-inline: 0.9rem; background: hsl(var(--sunset-card)); color: hsl(var(--sunset-ink)); font-size: 0.83rem; font-weight: 700; text-decoration: none; }
.sunset-region-section-header > a:hover { border-color: hsl(var(--sunset-primary)); color: hsl(var(--sunset-primary)); text-decoration: none; }
/* ── 빠른 메뉴: 타일 격자 ─────────────────────────────────── */
.sunset-region-quick-menu ul { display: grid; grid-template-columns: repeat(5, 1fr); gap: 0.85rem; border-top: 0; counter-reset: sunset-quick; }
.sunset-region-quick-menu li { border-bottom: 0; counter-increment: sunset-quick; }
.sunset-region-quick-menu a { position: relative; display: flex; flex-direction: column; align-items: flex-start; justify-content: flex-start; gap: 0.45rem; height: 100%; min-height: 7.25rem; padding: 1.15rem 1.1rem; background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-top: 3px solid hsl(var(--sunset-primary)); border-radius: 0.5rem; box-shadow: 0 14px 26px -24px hsl(var(--sunset-shadow) / 0.5); text-decoration: none; }
.sunset-region-quick-menu a::before { content: counter(sunset-quick, decimal-leading-zero); display: inline-flex; align-items: center; justify-content: center; width: 2.35rem; height: 2.35rem; border-radius: 50%; background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); font-size: 0.82rem; font-weight: 800; font-variant-numeric: tabular-nums; }
.sunset-region-quick-menu a:hover { border-color: hsl(var(--sunset-primary)); box-shadow: 0 20px 34px -24px hsl(var(--sunset-primary) / 0.55); transform: translateY(-2px); }
.sunset-region-quick-menu a:hover::before { background: hsl(var(--sunset-amber)); color: hsl(var(--sunset-ink)); }
.sunset-region-quick-menu a span:first-child { color: hsl(var(--sunset-ink)); font-size: 1.08rem; font-weight: 800; }
.sunset-region-quick-menu a span:last-child { max-width: none; color: hsl(var(--sunset-muted-foreground)); font-size: 0.83rem; line-height: 1.5; text-align: left; }
/* ── 지표 밴드 ────────────────────────────────────────────── */
.sunset-region-stat-band { background: linear-gradient(112deg, hsl(var(--sunset-ink)), hsl(var(--sunset-ink-2))); border: 0; border-bottom: 3px solid hsl(var(--sunset-amber)); border-radius: 0.5rem; padding: 1.6rem 2rem; }
.sunset-region-stat-band dl { gap: 0; }
.sunset-region-stat-band dl > div { border: 0; border-left: 1px solid hsl(0 0% 100% / 0.18); padding: 0.25rem 1.5rem; }
.sunset-region-stat-band dl > div:first-child { border-left: 0; padding-left: 0; }
.sunset-region-stat-band dd { color: hsl(42 94% 64%); font-size: 2.35rem; font-weight: 800; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
.sunset-region-stat-band dt { margin-top: 0.3rem; color: hsl(214 65% 86%); font-size: 0.86rem; font-weight: 600; }
/* ── 최신 콘텐츠: 공지형 목록 카드 ────────────────────────── */
.sunset-region-latest { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-radius: 0.5rem; padding: 1.5rem 1.75rem 0.75rem; box-shadow: 0 16px 30px -28px hsl(var(--sunset-shadow) / 0.5); }
.sunset-region-latest > div:last-child > a { align-items: center; gap: 1.25rem; padding: 0.95rem 0.35rem; border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-region-latest > div:last-child > a:hover { background: hsl(var(--sunset-muted)); }
.sunset-region-latest > div:last-child > a > span:first-child > span:first-child { display: inline-block; background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); border-radius: 0.25rem; padding: 0.14rem 0.5rem; font-size: 0.72rem; font-weight: 800; letter-spacing: 0.02em; }
.sunset-region-latest > div:last-child > a > span:first-child > span:nth-child(2) { margin-top: 0.35rem; color: hsl(var(--sunset-ink)); font-size: 1.02rem; font-weight: 700; }
.sunset-region-latest > div:last-child > a:hover > span:first-child > span:nth-child(2) { color: hsl(var(--sunset-primary)); }
.sunset-region-latest > div:last-child > a > span:first-child > span:nth-child(3) { margin-top: 0.25rem; font-size: 0.86rem; line-height: 1.55; }
.sunset-region-latest > div:last-child > a > span:first-child > span:last-child { margin-top: 0.35rem; font-size: 0.78rem; font-variant-numeric: tabular-nums; }
.sunset-region-latest img { width: 7.5rem; border-radius: var(--sunset-radius); border: 1px solid hsl(var(--sunset-border)); }
/* ── 기능 소개: 상품 카드 ─────────────────────────────────── */
.sunset-region-features > div, .sunset-region-features { counter-reset: sunset-feature; }
.sunset-region-features article, .sunset-region-features > div > article { counter-increment: sunset-feature; display: flex; flex-direction: column; height: 100%; background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-radius: 0.5rem; padding: 1.4rem 1.3rem; box-shadow: 0 14px 26px -24px hsl(var(--sunset-shadow) / 0.5); }
.sunset-region-features article::before { content: counter(sunset-feature, decimal-leading-zero); color: hsl(var(--sunset-amber)); font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; }
.sunset-region-features article:hover { border-color: hsl(var(--sunset-primary)); }
.sunset-region-features h3 { margin-top: 0.55rem; color: hsl(var(--sunset-ink)); font-size: 1.05rem; font-weight: 800; }
.sunset-region-features p { margin-top: 0.45rem; font-size: 0.88rem; line-height: 1.62; }
.sunset-region-features article > a { margin-top: auto; padding-top: 1rem; color: hsl(var(--sunset-primary)); font-size: 0.86rem; font-weight: 800; text-decoration: none; }
.sunset-region-features article > a::after { content: " →"; color: hsl(var(--sunset-article-accent)); }
/* ── CTA 밴드 ─────────────────────────────────────────────── */
.sunset-region-cta-band { background: linear-gradient(112deg, hsl(var(--sunset-primary)), hsl(var(--sunset-ink))); border-radius: 0.5rem; border-bottom: 4px solid hsl(var(--sunset-amber)); padding: 2.25rem 2.75rem; }
.sunset-region-cta-band h2 { font-size: 1.7rem; font-weight: 800; }
.sunset-region-cta-band a { border-radius: var(--sunset-radius); font-weight: 800; }
/* ── 목록·게시판·검색 화면 ────────────────────────────────── */
.sunset-screen-list, .sunset-screen-board, .sunset-screen-search, .sunset-screen-sitemap { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-top: 3px solid hsl(var(--sunset-primary)); border-radius: 0.5rem; padding: 1.75rem; }
.sunset-screen-list h1, .sunset-screen-board h1, .sunset-screen-search h1, .sunset-screen-sitemap h1 { color: hsl(var(--sunset-ink)); font-size: 1.8rem; font-weight: 800; letter-spacing: -0.03em; }
.sunset-screen-list a, .sunset-screen-board a { font-size: 0.95rem; }
.sunset-screen-card-list article, .sunset-screen-gallery-list article { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-top: 3px solid hsl(var(--sunset-amber)); border-radius: 0.5rem; }
.sunset-region-breadcrumb { font-size: 0.83rem; color: hsl(var(--sunset-muted-foreground)); margin-bottom: 0.9rem; }
.sunset-region-breadcrumb a { color: hsl(var(--sunset-muted-foreground)); }
.sunset-region-breadcrumb [aria-current] { color: hsl(var(--sunset-ink)); font-weight: 700; }
/* ── 게시물 ───────────────────────────────────────────────── */
.sunset-region-article { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-top: 3px solid hsl(var(--sunset-primary)); border-radius: 0.5rem; padding: 2.25rem 2.5rem; box-shadow: 0 18px 34px -30px hsl(var(--sunset-shadow) / 0.5); }
.sunset-region-article h1 { color: hsl(var(--sunset-article-ink)); font-size: clamp(1.8rem, 3.4vw, 2.4rem); font-weight: 800; line-height: 1.25; letter-spacing: -0.03em; }
.sunset-region-article h2 { color: hsl(var(--sunset-article-ink)); font-weight: 800; }
.sunset-region-article a { color: hsl(var(--sunset-article-link)); text-underline-offset: 3px; }
/* ── 블록 공통 ────────────────────────────────────────────── */
.sunset-block-heading { color: hsl(var(--sunset-ink)); font-size: 1.32rem; font-weight: 800; letter-spacing: -0.02em; border-left: 4px solid hsl(var(--sunset-amber)); padding-left: 0.65rem; }
.sunset-block-rich-text { font-size: 0.98rem; line-height: 1.78; }
.sunset-block-rich-text strong { color: hsl(var(--sunset-ink)); }
.sunset-block-card { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-card-foreground)); border: 1px solid hsl(var(--sunset-border)); border-top: 3px solid hsl(var(--sunset-amber)); border-radius: 0.5rem; box-shadow: 0 14px 26px -24px hsl(var(--sunset-shadow) / 0.5); padding: 1.35rem; }
.sunset-block-card:hover { border-color: hsl(var(--sunset-primary)); }
.sunset-block-card h3 { color: hsl(var(--sunset-ink)); font-size: 1.05rem; font-weight: 800; }
.sunset-block-card p { color: hsl(var(--sunset-muted-foreground)); font-size: 0.9rem; line-height: 1.62; }
.sunset-block-card a { color: hsl(var(--sunset-primary)); font-weight: 800; text-decoration: none; }
.sunset-block-card a::after { content: " →"; color: hsl(var(--sunset-article-accent)); }
/* 빠른 메뉴 블록 */
.sunset-block-quick-links { background: hsl(var(--sunset-muted)); border: 1px solid hsl(var(--sunset-border)); border-radius: 0.5rem; padding: 1.25rem; }
.sunset-block-quick-links > h3 { color: hsl(var(--sunset-ink)); font-size: 1.08rem; font-weight: 800; margin-bottom: 0.9rem; }
.sunset-block-quick-links ul { gap: 0.75rem; list-style: none; margin: 0; padding: 0; counter-reset: sunset-tile; }
.sunset-block-quick-links li { min-width: 0; counter-increment: sunset-tile; }
.sunset-block-quick-links a, .sunset-block-quick-links li > div { display: grid; grid-template-columns: 2.6rem 1fr; column-gap: 0.85rem; align-items: center; height: 100%; min-height: 5.5rem; padding: 1rem 1.05rem; background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-radius: 0.5rem; color: hsl(var(--sunset-ink)); text-decoration: none; }
.sunset-block-quick-links a::before, .sunset-block-quick-links li > div::before { content: counter(sunset-tile, decimal-leading-zero); grid-row: 1 / span 2; display: inline-flex; align-items: center; justify-content: center; width: 2.6rem; height: 2.6rem; border-radius: 50%; background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); font-size: 0.85rem; font-weight: 800; }
.sunset-block-quick-links a:hover { background: hsl(var(--sunset-primary)); border-color: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); }
.sunset-block-quick-links a:hover::before { background: hsl(var(--sunset-amber)); color: hsl(var(--sunset-ink)); }
.sunset-block-quick-links a > span:first-of-type, .sunset-block-quick-links li > div > span:first-of-type { font-size: 1rem; font-weight: 800; }
.sunset-block-quick-links a > span:first-of-type span:last-child { display: none; }
.sunset-block-quick-links a > span:last-of-type, .sunset-block-quick-links li > div > span:last-of-type { margin-top: 0.15rem; color: hsl(var(--sunset-muted-foreground)); font-size: 0.83rem; line-height: 1.5; }
.sunset-block-quick-links a:hover > span:last-of-type { color: hsl(214 75% 90%); }
/* 지표 카드 블록 */
.sunset-block-stats { background: linear-gradient(112deg, hsl(var(--sunset-ink)), hsl(var(--sunset-ink-2))); border-radius: 0.5rem; border-bottom: 3px solid hsl(var(--sunset-amber)); padding: 1.5rem 1.6rem; color: hsl(0 0% 100%); }
.sunset-block-stats > h3 { color: hsl(0 0% 100%); font-size: 1.08rem; font-weight: 800; margin-bottom: 1rem; }
.sunset-block-stats ul { gap: 0.85rem; list-style: none; margin: 0; padding: 0; }
.sunset-block-stats li { background: hsl(0 0% 100% / 0.07); border: 1px solid hsl(0 0% 100% / 0.16); border-radius: 0.5rem; padding: 1.1rem 1.15rem; min-width: 0; }
.sunset-block-stats li > span:first-child { color: hsl(214 65% 86%); font-size: 0.85rem; font-weight: 600; }
.sunset-block-stats li > span:nth-child(2) { display: block; margin-top: 0.3rem; color: hsl(42 94% 64%); font-size: 1.95rem; font-weight: 800; line-height: 1.15; letter-spacing: -0.025em; font-variant-numeric: tabular-nums; }
.sunset-block-stats li > span:last-child { display: block; margin-top: 0.35rem; color: hsl(214 60% 82%); font-size: 0.82rem; }
/* 공지 목록 블록 */
.sunset-block-notice-list { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-top: 3px solid hsl(var(--sunset-primary)); border-radius: 0.5rem; padding: 1.15rem 1.4rem 0.5rem; }
.sunset-block-notice-list > h3 { color: hsl(var(--sunset-ink)); font-size: 1.08rem; font-weight: 800; margin-bottom: 0.55rem; }
.sunset-block-notice-list ul { list-style: none; margin: 0; padding: 0; }
.sunset-block-notice-list li { border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-block-notice-list li:last-child { border-bottom: 0; }
.sunset-block-notice-list a, .sunset-block-notice-list li > div { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; min-height: 2.85rem; padding: 0.68rem 0.3rem; color: hsl(var(--sunset-foreground)); font-size: 0.93rem; font-weight: 600; text-decoration: none; }
.sunset-block-notice-list a::before { content: "공지"; flex-shrink: 0; background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); border-radius: 0.25rem; padding: 0.12rem 0.45rem; font-size: 0.72rem; font-weight: 800; }
.sunset-block-notice-list a > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sunset-block-notice-list a:hover { background: hsl(var(--sunset-accent)); color: hsl(var(--sunset-primary)); }
.sunset-block-notice-list time, .sunset-block-notice-list small { color: hsl(var(--sunset-muted-foreground)); font-size: 0.82rem; font-weight: 500; font-variant-numeric: tabular-nums; white-space: nowrap; }
/* 금리표 같은 표 */
.sunset-block-table { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-top: 3px solid hsl(var(--sunset-primary)); border-radius: 0.5rem; overflow: hidden; }
.sunset-block-table > h3 { color: hsl(var(--sunset-ink)); font-size: 1.05rem; font-weight: 800; padding: 1.1rem 1.25rem 0.35rem; }
.sunset-block-table table { border-collapse: collapse; font-size: 0.92rem; font-variant-numeric: tabular-nums; }
.sunset-block-table th { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-ink)); border-bottom: 2px solid hsl(var(--sunset-ink)); padding: 0.7rem 1rem; font-weight: 800; text-align: right; white-space: nowrap; }
.sunset-block-table th:first-child { text-align: left; }
.sunset-block-table td { padding: 0.7rem 1rem; text-align: right; border-top: 1px solid hsl(var(--sunset-border)); }
.sunset-block-table td:first-child { text-align: left; font-weight: 700; color: hsl(var(--sunset-ink)); }
.sunset-block-table tr:nth-child(even) td { background: hsl(var(--sunset-muted)); }
.sunset-block-table tbody tr:hover td { background: hsl(var(--sunset-accent)); }
/* 탭·아코디언·CTA·인용 */
.sunset-block-tabs [role="tablist"] { display: flex; flex-wrap: wrap; gap: 0; border-bottom: 2px solid hsl(var(--sunset-ink)); }
.sunset-block-tabs [role="tab"] { padding: 0.7rem 1.25rem; margin-bottom: -2px; color: hsl(var(--sunset-muted-foreground)); font-weight: 700; background: transparent; border: 0; border-bottom: 3px solid transparent; cursor: pointer; }
.sunset-block-tabs [role="tab"]:hover { color: hsl(var(--sunset-primary)); }
.sunset-block-tabs [role="tab"][aria-selected="true"] { color: hsl(var(--sunset-primary)); border-bottom-color: hsl(var(--sunset-amber)); }
.sunset-block-tabs [role="tabpanel"] { padding-top: 1.25rem; }
.sunset-block-accordion { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-radius: 0.5rem; padding-inline: 1.35rem; }
.sunset-block-accordion details { border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-block-accordion details:last-child { border-bottom: 0; }
.sunset-block-accordion summary { justify-content: flex-start; gap: 0.5rem; text-align: left; padding-block: 1rem; color: hsl(var(--sunset-ink)); font-weight: 700; cursor: pointer; }
.sunset-block-accordion summary::before { content: "Q "; color: hsl(var(--sunset-primary)); font-weight: 800; }
.sunset-block-accordion details[open] summary { color: hsl(var(--sunset-primary)); }
.sunset-block-cta { background: linear-gradient(112deg, hsl(var(--sunset-ink)), hsl(var(--sunset-primary))); color: hsl(0 0% 100%); border-radius: 0.5rem; border-bottom: 4px solid hsl(var(--sunset-amber)); padding: 2rem 2.25rem; }
.sunset-block-cta h3 { color: hsl(0 0% 100%); font-size: 1.35rem; font-weight: 800; }
.sunset-block-cta p { color: hsl(214 75% 90%); }
.sunset-block-cta a, .sunset-block-cta button { display: inline-flex; align-items: center; background: hsl(var(--sunset-amber)); color: hsl(var(--sunset-ink)); border: 0; border-radius: var(--sunset-radius); padding: 0.75rem 1.6rem; font-weight: 800; text-decoration: none; cursor: pointer; }
.sunset-block-quote { background: hsl(var(--sunset-accent)); color: hsl(var(--sunset-accent-foreground)); border-left: 4px solid hsl(var(--sunset-amber)); border-radius: 0 var(--sunset-radius) var(--sunset-radius) 0; padding: 1.1rem 1.35rem; font-weight: 600; }
.sunset-block-list { line-height: 1.7; }
.sunset-block-list li { padding-block: 0.35rem; border-bottom: 1px dotted hsl(var(--sunset-border)); }
.sunset-block-list li::marker { color: hsl(var(--sunset-article-accent)); font-weight: 800; }
.sunset-block-image img, .sunset-block-gallery img { border: 1px solid hsl(var(--sunset-border)); border-radius: 0.5rem; }
.sunset-block-divider { border: 0; height: 2px; background: linear-gradient(90deg, hsl(var(--sunset-ink)), hsl(var(--sunset-amber))); }
.sunset-block-code { background: hsl(var(--sunset-ink)); color: hsl(214 70% 90%); border-radius: 0.5rem; padding: 1rem 1.25rem; font-size: 0.85rem; overflow-x: auto; }
.sunset-block-file-download { background: hsl(var(--sunset-secondary)); border: 1px dashed hsl(var(--sunset-input)); border-radius: var(--sunset-radius); padding: 0.9rem 1.1rem; }
.sunset-block-file-download a { color: hsl(var(--sunset-primary)); font-weight: 800; }
.sunset-block-banner { background: linear-gradient(112deg, hsl(var(--sunset-primary)), hsl(var(--sunset-ink))); color: hsl(0 0% 100%); border-radius: 0.5rem; padding: 1.5rem; }
.sunset-block-banner a { color: hsl(42 94% 68%); font-weight: 800; }
.sunset-block-layout-row { gap: 1.25rem; }
.sunset-block-layout-row > * { min-width: 0; }
.sunset-screen-home .sunset-block-card { height: 100%; }
.sunset-region-popup { background: hsl(var(--sunset-popover)); color: hsl(var(--sunset-popover-foreground)); border-top: 4px solid hsl(var(--sunset-amber)); border-radius: 0.75rem; box-shadow: 0 32px 64px -28px hsl(var(--sunset-shadow) / 0.55); padding: 1.75rem; }
.sunset-region-popup h2 { color: hsl(var(--sunset-ink)); }
.sunset-screen-not-found a, .sunset-screen-error a { background: hsl(var(--sunset-amber)); color: hsl(var(--sunset-ink)); border-radius: var(--sunset-radius); font-weight: 800; }
/* ── 푸터 ─────────────────────────────────────────────────── */
.sunset-region-footer { background: hsl(var(--sunset-ink)); color: hsl(214 45% 82%); border-top: 3px solid hsl(var(--sunset-amber)); font-size: 0.88rem; }
.sunset-region-footer :is(a, p, span, li) { color: hsl(214 45% 82%); }
.sunset-region-footer a:hover { color: hsl(var(--sunset-amber)); }
.sunset-region-footer > div > div:first-child { padding-block: 2rem 1.5rem; }
.sunset-region-footer > div > div:last-child { border-top-color: hsl(0 0% 100% / 0.16); padding-block: 1.1rem; font-size: 0.78rem; }
/* ── 반응형 ───────────────────────────────────────────────── */
@media (max-width: 1024px) {
  .sunset-region-quick-menu ul { grid-template-columns: repeat(3, 1fr); }
  .sunset-region-hero { padding: 2rem; }
  .sunset-region-hero > div { gap: 1.75rem; }
}
@media (max-width: 640px) {
  body { font-size: 14.5px; }
  .sunset-region-main > div { padding-top: 1rem; }
  .sunset-screen-home, .sunset-screen-landing, .sunset-screen-section-hub { gap: 1.5rem; }
  .sunset-region-hero { padding: 1.6rem 1.25rem; border-radius: 0.5rem; }
  .sunset-region-hero h1 { font-size: 2rem; }
  .sunset-region-hero div > p:nth-of-type(2) { font-size: 1.12rem; }
  .sunset-region-hero > div > div > ul { margin-top: 1.4rem; }
  .sunset-region-notice-panel { padding: 1.1rem 1.15rem; }
  .sunset-region-notice-panel li a span:first-child { white-space: normal; }
  .sunset-region-quick-menu ul { grid-template-columns: repeat(2, 1fr); gap: 0.65rem; }
  .sunset-region-quick-menu a { min-height: 6.5rem; padding: 1rem 0.9rem; }
  .sunset-region-stat-band { padding: 1.25rem 1.1rem; }
  .sunset-region-stat-band dl > div { border-left: 0; padding: 0.6rem 0.5rem; }
  .sunset-region-stat-band dd { font-size: 1.7rem; }
  .sunset-region-latest { padding: 1.15rem 1.1rem 0.5rem; }
  .sunset-region-latest img { display: none; }
  .sunset-region-section-header h2 { font-size: 1.25rem; }
  .sunset-region-cta-band { padding: 1.6rem 1.25rem; }
  .sunset-region-article { padding: 1.4rem 1.15rem; }
  .sunset-screen-list, .sunset-screen-board, .sunset-screen-search, .sunset-screen-sitemap { padding: 1.15rem; }
  .sunset-block-heading { font-size: 1.18rem; }
  .sunset-block-quick-links { padding: 1rem; }
  .sunset-block-stats { padding: 1.15rem; }
  .sunset-block-stats li > span:nth-child(2) { font-size: 1.5rem; }
  .sunset-block-notice-list { padding-inline: 1rem; }
  .sunset-block-notice-list a > span { white-space: normal; }
  .sunset-block-table table { font-size: 0.85rem; }
  .sunset-block-table th, .sunset-block-table td { padding: 0.55rem 0.6rem; }
  .sunset-block-cta { padding: 1.5rem 1.25rem; }
  .sunset-block-tabs [role="tab"] { padding: 0.6rem 0.85rem; }
}
.sunset-region-hero a.bg-foreground { background: hsl(var(--sunset-amber)); color: hsl(var(--sunset-ink)); }

@media (max-width: 640px) {
  .sunset-region-masthead { gap: 0.5rem; padding-block: 0.7rem; }
  .sunset-region-masthead > a:first-child { gap: 0.5rem; }
  .sunset-region-masthead > a:first-child span span { font-size: 1.18rem; }
  .sunset-region-masthead summary { padding-inline: 0.85rem; }
}

.sunset-block-accordion summary > span:last-child { margin-left: auto; }
@media (min-width: 1024px) {
  .sunset-region-latest > div:last-child { display: grid; grid-template-columns: 1fr 1fr; column-gap: 2.25rem; }
}
@media (max-width: 640px) {
  .sunset-block-quick-links a, .sunset-block-quick-links li > div { grid-template-columns: 2.2rem 1fr; column-gap: 0.65rem; padding: 0.85rem 0.8rem; min-height: 5rem; }
  .sunset-block-quick-links a::before, .sunset-block-quick-links li > div::before { width: 2.2rem; height: 2.2rem; font-size: 0.78rem; }
  .sunset-block-stats li > span:nth-child(2) { font-size: 1.35rem; white-space: nowrap; }
}

.sunset-region-hero aside a { display: block; }
.sunset-region-hero aside a:hover { text-decoration: underline; text-underline-offset: 3px; }
.sunset-region-header input { background: transparent; border: 0; box-shadow: none; }
.sunset-region-hero a.bg-foreground { color: hsl(var(--sunset-ink)); }
`,
  },
  {
    code: 'digital-banking',
    name: '디지털 뱅킹형',
    description:
      '알약형 메뉴와 버튼, 큰 둥근 히어로·빠른 메뉴·상품 카드와 지표·공지 카드로 모바일 앱형 디지털 뱅킹 골격을 재현한 디자인입니다.',
    cssText: `/* SUNSET CMS 샘플 테마 — 디지털 뱅킹형
   모바일 앱처럼 부드러운 디지털 뱅킹 골격을 CSS만으로 재현합니다.
   연한 블루그레이 배경, 알약형 메뉴와 버튼, 큰 둥근 히어로 카드와
   최신 소식 패널, 아이콘형 빠른 메뉴, 상품 카드, 지표·공지 카드가
   같은 HTML을 앱형 금융 화면으로 바꿉니다. */
:root {
  --sunset-background: 210 44% 96%;
  --sunset-foreground: 222 36% 16%;
  --sunset-card: 0 0% 100%;
  --sunset-card-foreground: 222 36% 16%;
  --sunset-popover: 0 0% 100%;
  --sunset-popover-foreground: 222 36% 16%;
  --sunset-primary: 205 86% 38%;
  --sunset-primary-foreground: 0 0% 100%;
  --sunset-secondary: 199 72% 93%;
  --sunset-secondary-foreground: 205 62% 24%;
  --sunset-muted: 210 38% 93%;
  --sunset-muted-foreground: 215 18% 42%;
  --sunset-accent: 174 56% 90%;
  --sunset-accent-foreground: 180 56% 22%;
  --sunset-destructive: 4 66% 44%;
  --sunset-destructive-foreground: 0 0% 100%;
  --sunset-border: 210 32% 88%;
  --sunset-input: 210 26% 78%;
  --sunset-ring: 199 89% 40%;
  --sunset-radius: 1.25rem;
  --sunset-ink: 222 46% 18%;
  --sunset-ink-2: 215 55% 26%;
  --sunset-amber: 199 89% 42%;
  --sunset-coral: 174 72% 36%;
  --sunset-paper: 210 46% 97%;
  --sunset-shadow: 212 42% 30%;
  --sunset-article-link: 205 86% 36%;
  --sunset-article-accent: 174 72% 30%;
  --sunset-article-ink: 222 46% 16%;
  --sunset-font-sans: "Pretendard Variable", Pretendard, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif;
  --sunset-content-width: 1180px;
  --sunset-article-width: 900px;
}
body { background: hsl(var(--sunset-background)); color: hsl(var(--sunset-foreground)); font-size: 15.5px; letter-spacing: -0.01em; }
::selection { background: hsl(var(--sunset-accent)); color: hsl(var(--sunset-accent-foreground)); }
:focus-visible { outline: 3px solid hsl(var(--sunset-ring)); outline-offset: 3px; }
/* ── 헤더 ─────────────────────────────────────────────────── */
.sunset-region-header { background: hsl(var(--sunset-card) / 0.96); border-bottom: 1px solid hsl(var(--sunset-border)); box-shadow: 0 14px 34px -28px hsl(var(--sunset-shadow) / 0.45); }
.sunset-region-utility { background: hsl(var(--sunset-muted)); color: hsl(var(--sunset-muted-foreground)); border-bottom: 0; font-size: 12px; }
.sunset-region-utility > div { height: 2.125rem; }
.sunset-region-utility a { min-height: 2.125rem; padding-inline: 0.75rem; color: hsl(var(--sunset-muted-foreground)); font-weight: 600; }
.sunset-region-utility a:hover { color: hsl(var(--sunset-primary)); }
.sunset-region-utility a[aria-current] { color: hsl(var(--sunset-primary)); font-weight: 800; }
.sunset-region-masthead { padding-block: 1.05rem; }
.sunset-region-masthead > a:first-child span span { color: hsl(var(--sunset-ink)); font-size: 1.5rem; font-weight: 800; letter-spacing: -0.03em; }
.sunset-region-masthead form label { height: 3rem; border: 1px solid transparent; border-radius: 999px; background: hsl(var(--sunset-muted)); overflow: hidden; }
.sunset-region-masthead form label:focus-within { border-color: hsl(var(--sunset-primary)); background: hsl(var(--sunset-card)); }
.sunset-region-masthead form input { width: 16.5rem; padding-inline: 1.2rem; font-size: 0.92rem; color: hsl(var(--sunset-foreground)); background: transparent; border: 0; }
.sunset-region-masthead form button { background: linear-gradient(90deg, hsl(174 72% 30%), hsl(var(--sunset-primary))); color: hsl(0 0% 100%); border-radius: 999px; margin: 0.25rem; padding-inline: 1.25rem; font-weight: 800; }
/* GNB 알약 메뉴 */
.sunset-region-header > div:last-child { background: hsl(var(--sunset-card)); border-block: 0; }
.sunset-region-gnb { gap: 0.4rem; padding-block: 0.65rem; }
.sunset-region-gnb > span > a { height: 2.9rem; padding-inline: 1.35rem; border-radius: 999px; color: hsl(var(--sunset-muted-foreground)); font-size: 1rem; font-weight: 700; }
.sunset-region-gnb > span > a:hover { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-secondary-foreground)); }
.sunset-region-gnb > span > a[aria-current] { background: linear-gradient(90deg, hsl(174 72% 30%), hsl(var(--sunset-primary))); color: hsl(0 0% 100%); box-shadow: 0 12px 22px -14px hsl(var(--sunset-primary) / 0.75); }
.sunset-region-gnb > span:last-child > a { color: hsl(var(--sunset-primary)); background: hsl(var(--sunset-secondary)); }
/* 메가메뉴 카드 패널 */
.sunset-region-megamenu { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-radius: 0 0 1.75rem 1.75rem; box-shadow: 0 36px 60px -34px hsl(var(--sunset-shadow) / 0.5); }
.sunset-region-megamenu > div { padding-block: 1.75rem 2rem; }
.sunset-region-megamenu > div > a { min-height: 2.5rem; color: hsl(var(--sunset-ink)); font-size: 1.25rem; font-weight: 800; }
.sunset-region-megamenu > div > ul { margin-top: 1.1rem; gap: 1rem; }
.sunset-region-megamenu > div > ul > li { background: hsl(var(--sunset-muted)); border-radius: 1.25rem; padding: 1.1rem 1.15rem; }
.sunset-region-megamenu > div > ul > li > a { min-height: 2.25rem; color: hsl(var(--sunset-ink)); font-size: 0.98rem; font-weight: 800; }
.sunset-region-megamenu > div > ul > li > a:hover { color: hsl(var(--sunset-primary)); text-decoration: none; }
.sunset-region-megamenu li li a { min-height: 2.1rem; padding-inline: 0.65rem; margin-inline: -0.65rem; border-radius: 999px; color: hsl(var(--sunset-muted-foreground)); font-size: 0.9rem; }
.sunset-region-megamenu li li a:hover { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-primary)); font-weight: 700; }
.sunset-region-megamenu a[aria-current] { color: hsl(var(--sunset-primary)); font-weight: 800; }
.sunset-region-lnb { font-size: 0.92rem; }
.sunset-region-header .sunset-region-lnb a { color: hsl(var(--sunset-foreground)); }
/* ── 본문 골격 ────────────────────────────────────────────── */
.sunset-region-main { background: transparent; }
.sunset-region-main > div { padding-top: 1.75rem; padding-bottom: 3.5rem; }
.sunset-screen-home, .sunset-screen-landing, .sunset-screen-section-hub { display: flex; flex-direction: column; gap: 2rem; }
.sunset-screen-home > *, .sunset-screen-landing > *, .sunset-screen-section-hub > * { margin-top: 0 !important; }
.sunset-region-banner { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-ink)); border-radius: 1.5rem; box-shadow: 0 18px 36px -28px hsl(var(--sunset-shadow) / 0.5); padding: 1rem 1.5rem; font-weight: 700; }
/* ── 히어로 ───────────────────────────────────────────────── */
.sunset-region-hero { position: relative; overflow: hidden; background: radial-gradient(34rem 22rem at 92% -25%, hsl(174 72% 52% / 0.5), transparent 62%), radial-gradient(24rem 18rem at -6% 118%, hsl(221 84% 62% / 0.45), transparent 60%), linear-gradient(122deg, hsl(174 72% 28%) 0%, hsl(var(--sunset-primary)) 58%, hsl(221 84% 48%) 115%); color: hsl(0 0% 100%); border-radius: 2rem; padding: 2.4rem 2.6rem; box-shadow: 0 36px 64px -38px hsl(var(--sunset-primary) / 0.65); }
.sunset-region-hero > div { gap: 2.75rem; }
.sunset-region-hero p:first-child { color: hsl(174 80% 86%); font-size: 0.78rem; font-weight: 800; letter-spacing: 0.18em; }
.sunset-region-hero h1 { margin-top: 0.65rem; color: hsl(0 0% 100%); font-size: clamp(2.2rem, 4vw, 3.1rem); font-weight: 800; line-height: 1.08; letter-spacing: -0.035em; }
.sunset-region-hero h2, .sunset-region-hero h3 { color: hsl(0 0% 100%); }
.sunset-region-hero div > p:nth-of-type(2) { margin-top: 1.05rem; max-width: 34rem; color: hsl(0 0% 100%); font-size: 1.36rem; font-weight: 700; line-height: 1.45; letter-spacing: -0.02em; }
.sunset-region-hero div > p:nth-of-type(3) { margin-top: 0.75rem; max-width: 32rem; color: hsl(199 90% 94%); font-size: 1rem; line-height: 1.68; }
.sunset-region-hero p, .sunset-region-hero li { color: hsl(199 90% 94%); }
.sunset-region-hero div > div { margin-top: 1.75rem; gap: 0.8rem; }
.sunset-region-hero a { display: inline-flex; align-items: center; justify-content: center; min-height: 3.25rem; background: hsl(0 0% 100%); color: hsl(205 86% 30%); border-radius: 999px; padding: 0.8rem 1.8rem; font-weight: 800; text-decoration: none; box-shadow: 0 16px 30px -18px hsl(222 46% 18% / 0.55); }
.sunset-region-hero a.bg-foreground { background: hsl(0 0% 100%); color: hsl(205 86% 30%); }
.sunset-region-hero div > div > a + a { background: hsl(0 0% 100% / 0.14); color: hsl(0 0% 100%); border: 1px solid hsl(0 0% 100% / 0.6); box-shadow: none; text-decoration: none; }
.sunset-region-hero div > div > a + a:hover { background: hsl(0 0% 100% / 0.24); color: hsl(0 0% 100%); }
.sunset-region-hero > div > div > ul { margin-top: 1.6rem; border-top: 1px solid hsl(0 0% 100% / 0.28); padding-top: 1.05rem; gap: 0.5rem 1.75rem; font-size: 0.88rem; }
.sunset-region-hero > div > div > ul li::before { content: "✓ "; color: hsl(174 80% 82%); font-weight: 800; }
.sunset-region-notice-panel { align-self: stretch; display: flex; flex-direction: column; background: hsl(var(--sunset-card)); color: hsl(var(--sunset-card-foreground)); border-radius: 1.5rem; padding: 1.5rem 1.6rem; box-shadow: 0 26px 46px -28px hsl(222 46% 18% / 0.55); }
.sunset-region-hero aside { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-card-foreground)); border-radius: 1.5rem; padding: 1.5rem 1.6rem; }
.sunset-region-notice-panel > div:first-of-type { border-bottom: 1px solid hsl(var(--sunset-border)); padding-bottom: 0.75rem; }
.sunset-region-notice-panel h2 { color: hsl(var(--sunset-ink)); font-size: 1.08rem; font-weight: 800; }
.sunset-region-notice-panel > div:first-of-type a { min-height: 1.9rem; background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); border-radius: 999px; padding: 0.25rem 0.8rem; font-size: 0.8rem; box-shadow: none; }
.sunset-region-notice-panel li { border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-region-notice-panel li:last-child { border-bottom: 0; }
.sunset-region-notice-panel li a { display: flex; align-items: center; justify-content: space-between; gap: 1rem; min-height: 3.1rem; padding: 0.75rem 0.6rem; margin-inline: -0.6rem; background: transparent; color: hsl(var(--sunset-foreground)); border-radius: 1rem; font-size: 0.94rem; font-weight: 600; box-shadow: none; }
.sunset-region-notice-panel li a:hover { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); }
.sunset-region-notice-panel li a span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sunset-region-notice-panel li a span:last-child { flex-shrink: 0; margin-top: 0; background: hsl(var(--sunset-muted)); color: hsl(var(--sunset-muted-foreground)); border-radius: 999px; padding: 0.18rem 0.65rem; font-size: 0.76rem; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.sunset-region-notice-panel > a:last-child { min-height: 2.6rem; margin-top: 0.9rem; background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); border-radius: 999px; padding: 0.55rem 1.15rem; font-size: 0.87rem; box-shadow: none; }
.sunset-region-notice-panel > a:last-child:hover { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); }
.sunset-region-notice-panel > a:last-child { margin-top: auto; }
.sunset-region-notice-panel ul { margin-bottom: 1rem; }
/* ── 섹션 제목 ────────────────────────────────────────────── */
.sunset-region-section-header { align-items: center; border-bottom: 0; padding-bottom: 0; margin-bottom: 1.2rem; }
.sunset-region-section-header h2 { color: hsl(var(--sunset-ink)); font-size: 1.55rem; font-weight: 800; letter-spacing: -0.025em; }
.sunset-region-section-header p { margin-top: 0.3rem; font-size: 0.92rem; }
.sunset-region-section-header > a { min-height: 2.5rem; border-radius: 999px; padding-inline: 1.05rem; background: hsl(var(--sunset-card)); color: hsl(var(--sunset-primary)); font-size: 0.85rem; font-weight: 800; text-decoration: none; box-shadow: 0 12px 24px -18px hsl(var(--sunset-shadow) / 0.55); }
.sunset-region-section-header > a:hover { background: hsl(var(--sunset-secondary)); text-decoration: none; }
/* ── 빠른 메뉴 ────────────────────────────────────────────── */
.sunset-region-quick-menu { background: hsl(var(--sunset-card)); border-radius: 2rem; box-shadow: 0 28px 52px -40px hsl(var(--sunset-shadow) / 0.5); padding: 1.6rem; }
.sunset-region-quick-menu ul { display: grid; grid-template-columns: repeat(5, 1fr); gap: 1rem; border-top: 0; counter-reset: sunset-quick; }
.sunset-region-quick-menu li { border-bottom: 0; counter-increment: sunset-quick; }
.sunset-region-quick-menu a { display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 0.5rem; height: 100%; min-height: 8rem; padding: 1.3rem 0.9rem; background: hsl(var(--sunset-accent)); border-radius: 1.5rem; text-align: center; text-decoration: none; transition: transform 0.18s ease, background 0.18s ease; }
.sunset-region-quick-menu a::before { content: counter(sunset-quick, decimal-leading-zero); display: inline-flex; align-items: center; justify-content: center; width: 3.1rem; height: 3.1rem; border-radius: 50%; background: hsl(var(--sunset-card)); color: hsl(var(--sunset-coral)); font-size: 0.9rem; font-weight: 800; box-shadow: 0 12px 22px -16px hsl(var(--sunset-shadow) / 0.6); }
.sunset-region-quick-menu a:hover { background: linear-gradient(140deg, hsl(174 72% 30%), hsl(var(--sunset-primary))); transform: translateY(-3px); }
.sunset-region-quick-menu a span:first-child { color: hsl(var(--sunset-ink)); font-size: 1.05rem; font-weight: 800; }
.sunset-region-quick-menu a span:last-child { max-width: none; color: hsl(var(--sunset-muted-foreground)); font-size: 0.82rem; line-height: 1.5; text-align: center; }
.sunset-region-quick-menu a:hover span:first-child { color: hsl(0 0% 100%); }
.sunset-region-quick-menu a:hover span:last-child { color: hsl(199 90% 92%); }
/* ── 지표 밴드 ────────────────────────────────────────────── */
.sunset-region-stat-band { background: hsl(var(--sunset-card)); border: 0; border-radius: 2rem; box-shadow: 0 28px 52px -40px hsl(var(--sunset-shadow) / 0.5); padding: 1.6rem; }
.sunset-region-stat-band dl { gap: 1rem; }
.sunset-region-stat-band dl > div { background: hsl(var(--sunset-muted)); border: 0; border-radius: 1.25rem; padding: 1.25rem 1.3rem; }
.sunset-region-stat-band dd { color: hsl(var(--sunset-primary)); background: linear-gradient(90deg, hsl(174 72% 28%), hsl(var(--sunset-primary))); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; font-size: 2.4rem; font-weight: 800; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
.sunset-region-stat-band dt { margin-top: 0.35rem; color: hsl(var(--sunset-muted-foreground)); font-size: 0.88rem; font-weight: 600; }
/* ── 최신 콘텐츠 ──────────────────────────────────────────── */
.sunset-region-latest { background: hsl(var(--sunset-card)); border-radius: 2rem; box-shadow: 0 28px 52px -40px hsl(var(--sunset-shadow) / 0.5); padding: 1.7rem 1.8rem 0.9rem; }
.sunset-region-latest > div:last-child > a { align-items: center; gap: 1.25rem; padding: 1rem 0.8rem; margin-inline: -0.8rem; border-bottom: 1px solid hsl(var(--sunset-border)); border-radius: 1.1rem; }
.sunset-region-latest > div:last-child > a:hover { background: hsl(var(--sunset-secondary)); }
.sunset-region-latest > div:last-child > a > span:first-child > span:first-child { display: inline-block; background: hsl(var(--sunset-accent)); color: hsl(var(--sunset-accent-foreground)); border-radius: 999px; padding: 0.16rem 0.6rem; font-size: 0.72rem; font-weight: 800; }
.sunset-region-latest > div:last-child > a > span:first-child > span:nth-child(2) { margin-top: 0.4rem; color: hsl(var(--sunset-ink)); font-size: 1.05rem; font-weight: 700; }
.sunset-region-latest > div:last-child > a:hover > span:first-child > span:nth-child(2) { color: hsl(var(--sunset-primary)); }
.sunset-region-latest > div:last-child > a > span:first-child > span:nth-child(3) { margin-top: 0.28rem; font-size: 0.9rem; line-height: 1.58; }
.sunset-region-latest > div:last-child > a > span:first-child > span:last-child { margin-top: 0.38rem; font-size: 0.8rem; font-variant-numeric: tabular-nums; }
.sunset-region-latest img { width: 8rem; border-radius: 1.1rem; }
/* ── 기능 소개 상품 카드 ──────────────────────────────────── */
.sunset-region-features > div, .sunset-region-features { counter-reset: sunset-feature; }
.sunset-region-features article, .sunset-region-features > div > article { counter-increment: sunset-feature; display: flex; flex-direction: column; height: 100%; background: hsl(var(--sunset-card)); border: 0; border-radius: 1.6rem; padding: 1.6rem 1.45rem; box-shadow: 0 24px 44px -34px hsl(var(--sunset-shadow) / 0.5); transition: transform 0.18s ease; }
.sunset-region-features article::before { content: counter(sunset-feature, decimal-leading-zero); display: inline-flex; align-items: center; justify-content: center; width: 2.7rem; height: 2.7rem; border-radius: 50%; background: hsl(var(--sunset-accent)); color: hsl(var(--sunset-coral)); font-size: 0.88rem; font-weight: 800; }
.sunset-region-features article:hover { transform: translateY(-3px); }
.sunset-region-features h3 { margin-top: 0.9rem; color: hsl(var(--sunset-ink)); font-size: 1.08rem; font-weight: 800; }
.sunset-region-features p { margin-top: 0.5rem; font-size: 0.92rem; line-height: 1.65; }
.sunset-region-features article > a { align-self: flex-start; margin-top: auto; padding: 0.5rem 1rem; border-radius: 999px; background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-secondary-foreground)); font-size: 0.85rem; font-weight: 800; text-decoration: none; }
.sunset-region-features article > a:hover { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); }
/* ── CTA 밴드 ─────────────────────────────────────────────── */
.sunset-region-cta-band { background: linear-gradient(122deg, hsl(174 72% 28%), hsl(var(--sunset-primary))); border-radius: 2rem; padding: 2.5rem 2.9rem; box-shadow: 0 34px 60px -40px hsl(var(--sunset-primary) / 0.65); }
.sunset-region-cta-band h2 { font-size: 1.8rem; font-weight: 800; }
.sunset-region-cta-band a { border-radius: 999px; font-weight: 800; }
/* ── 목록·검색 화면 ───────────────────────────────────────── */
.sunset-screen-list, .sunset-screen-board, .sunset-screen-search, .sunset-screen-sitemap { background: hsl(var(--sunset-card)); border-radius: 2rem; box-shadow: 0 28px 52px -42px hsl(var(--sunset-shadow) / 0.5); padding: 2rem; }
.sunset-screen-list h1, .sunset-screen-board h1, .sunset-screen-search h1, .sunset-screen-sitemap h1 { color: hsl(var(--sunset-ink)); font-size: 1.9rem; font-weight: 800; letter-spacing: -0.03em; }
.sunset-screen-card-list article, .sunset-screen-gallery-list article { background: hsl(var(--sunset-card)); border: 0; border-radius: 1.5rem; box-shadow: 0 24px 44px -36px hsl(var(--sunset-shadow) / 0.5); }
.sunset-region-breadcrumb { font-size: 0.85rem; color: hsl(var(--sunset-muted-foreground)); margin-bottom: 1rem; }
.sunset-region-breadcrumb a { background: hsl(var(--sunset-card)); border-radius: 999px; padding: 0.32rem 0.85rem; color: hsl(var(--sunset-muted-foreground)); box-shadow: 0 10px 20px -16px hsl(var(--sunset-shadow) / 0.55); }
.sunset-region-breadcrumb [aria-current] { color: hsl(var(--sunset-primary)); font-weight: 800; }
/* ── 게시물 ───────────────────────────────────────────────── */
.sunset-region-article { background: hsl(var(--sunset-card)); border-radius: 2rem; box-shadow: 0 30px 56px -42px hsl(var(--sunset-shadow) / 0.5); padding: 2.6rem 2.7rem; }
.sunset-region-article h1 { color: hsl(var(--sunset-article-ink)); font-size: clamp(1.9rem, 3.6vw, 2.55rem); font-weight: 800; line-height: 1.25; letter-spacing: -0.03em; }
.sunset-region-article h2 { color: hsl(var(--sunset-article-ink)); font-weight: 800; letter-spacing: -0.02em; }
.sunset-region-article a { color: hsl(var(--sunset-article-link)); font-weight: 600; text-decoration-color: hsl(var(--sunset-coral)); text-decoration-thickness: 2px; text-underline-offset: 3px; }
/* ── 블록 공통 ────────────────────────────────────────────── */
.sunset-block-heading { color: hsl(var(--sunset-ink)); font-size: 1.45rem; font-weight: 800; letter-spacing: -0.02em; }
.sunset-block-rich-text { font-size: 1rem; line-height: 1.85; }
.sunset-block-rich-text strong { color: hsl(var(--sunset-ink)); }
.sunset-block-card { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-card-foreground)); border: 0; border-radius: 1.6rem; box-shadow: 0 24px 44px -34px hsl(var(--sunset-shadow) / 0.5); padding: 1.7rem; transition: transform 0.18s ease; }
.sunset-block-card:hover { transform: translateY(-3px); }
.sunset-block-card h3 { color: hsl(var(--sunset-ink)); font-size: 1.12rem; font-weight: 800; }
.sunset-block-card p { color: hsl(var(--sunset-muted-foreground)); line-height: 1.65; }
.sunset-block-card a { display: inline-flex; background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-secondary-foreground)); border-radius: 999px; padding: 0.48rem 1.05rem; font-weight: 800; text-decoration: none; }
.sunset-block-card a:hover { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); }
/* 빠른 메뉴 블록 */
.sunset-block-quick-links { background: hsl(var(--sunset-card)); border-radius: 2rem; box-shadow: 0 28px 52px -42px hsl(var(--sunset-shadow) / 0.5); padding: 1.6rem; }
.sunset-block-quick-links > h3 { color: hsl(var(--sunset-ink)); font-size: 1.15rem; font-weight: 800; margin-bottom: 1.05rem; }
.sunset-block-quick-links ul { gap: 1rem; list-style: none; margin: 0; padding: 0; counter-reset: sunset-tile; }
.sunset-block-quick-links li { min-width: 0; counter-increment: sunset-tile; }
.sunset-block-quick-links a, .sunset-block-quick-links li > div { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.4rem; height: 100%; min-height: 7.25rem; padding: 1.2rem 0.8rem; background: hsl(var(--sunset-accent)); border-radius: 1.5rem; color: hsl(var(--sunset-ink)); text-align: center; text-decoration: none; transition: transform 0.18s ease, background 0.18s ease; }
.sunset-block-quick-links a::before, .sunset-block-quick-links li > div::before { content: counter(sunset-tile, decimal-leading-zero); display: inline-flex; align-items: center; justify-content: center; width: 2.9rem; height: 2.9rem; border-radius: 50%; background: hsl(var(--sunset-card)); color: hsl(var(--sunset-coral)); font-size: 0.87rem; font-weight: 800; }
.sunset-block-quick-links a:hover { background: linear-gradient(140deg, hsl(174 72% 30%), hsl(var(--sunset-primary))); color: hsl(0 0% 100%); transform: translateY(-3px); }
.sunset-block-quick-links a > span:first-of-type, .sunset-block-quick-links li > div > span:first-of-type { font-size: 1rem; font-weight: 800; }
.sunset-block-quick-links a > span:first-of-type span:last-child { display: none; }
.sunset-block-quick-links a > span:last-of-type, .sunset-block-quick-links li > div > span:last-of-type { margin-top: 0; color: hsl(var(--sunset-muted-foreground)); font-size: 0.83rem; line-height: 1.5; }
.sunset-block-quick-links a:hover > span:last-of-type { color: hsl(199 90% 92%); }
/* 지표 카드 블록 */
.sunset-block-stats { background: hsl(var(--sunset-card)); border-radius: 2rem; box-shadow: 0 28px 52px -42px hsl(var(--sunset-shadow) / 0.5); padding: 1.7rem; }
.sunset-block-stats > h3 { color: hsl(var(--sunset-ink)); font-size: 1.15rem; font-weight: 800; margin-bottom: 1.05rem; }
.sunset-block-stats ul { gap: 1rem; list-style: none; margin: 0; padding: 0; }
.sunset-block-stats li { background: hsl(var(--sunset-muted)); border-radius: 1.3rem; padding: 1.25rem 1.3rem; min-width: 0; }
.sunset-block-stats li > span:first-child { color: hsl(var(--sunset-muted-foreground)); font-size: 0.87rem; font-weight: 600; }
.sunset-block-stats li > span:nth-child(2) { display: block; margin-top: 0.3rem; color: hsl(var(--sunset-primary)); background: linear-gradient(90deg, hsl(174 72% 28%), hsl(var(--sunset-primary))); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; font-size: 1.85rem; font-weight: 800; line-height: 1.2; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; white-space: nowrap; }
.sunset-block-stats li > span:last-child { display: block; margin-top: 0.4rem; color: hsl(var(--sunset-muted-foreground)); font-size: 0.84rem; }
/* 공지 목록 블록 */
.sunset-block-notice-list { background: hsl(var(--sunset-card)); border-radius: 2rem; box-shadow: 0 28px 52px -42px hsl(var(--sunset-shadow) / 0.5); padding: 1.35rem 1.6rem 0.7rem; }
.sunset-block-notice-list > h3 { color: hsl(var(--sunset-ink)); font-size: 1.15rem; font-weight: 800; margin-bottom: 0.7rem; }
.sunset-block-notice-list ul { list-style: none; margin: 0; padding: 0; }
.sunset-block-notice-list li { border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-block-notice-list li:last-child { border-bottom: 0; }
.sunset-block-notice-list a, .sunset-block-notice-list li > div { display: flex; align-items: center; justify-content: space-between; gap: 1rem; min-height: 3.2rem; padding: 0.8rem 0.7rem; margin-inline: -0.7rem; border-radius: 1rem; color: hsl(var(--sunset-foreground)); font-size: 0.95rem; font-weight: 600; text-decoration: none; }
.sunset-block-notice-list a::before { content: "공지"; flex-shrink: 0; background: hsl(var(--sunset-accent)); color: hsl(var(--sunset-accent-foreground)); border-radius: 999px; padding: 0.18rem 0.6rem; font-size: 0.72rem; font-weight: 800; }
.sunset-block-notice-list a > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sunset-block-notice-list a:hover { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); }
.sunset-block-notice-list time, .sunset-block-notice-list small { background: hsl(var(--sunset-muted)); color: hsl(var(--sunset-muted-foreground)); border-radius: 999px; padding: 0.18rem 0.7rem; font-size: 0.78rem; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
/* 표 */
.sunset-block-table { background: hsl(var(--sunset-card)); border-radius: 1.6rem; box-shadow: 0 28px 52px -44px hsl(var(--sunset-shadow) / 0.5); overflow: hidden; }
.sunset-block-table > h3 { color: hsl(var(--sunset-ink)); font-size: 1.12rem; font-weight: 800; padding: 1.35rem 1.5rem 0.4rem; }
.sunset-block-table table { border-collapse: collapse; font-variant-numeric: tabular-nums; }
.sunset-block-table th { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-secondary-foreground)); padding: 0.95rem 1.35rem; font-size: 0.83rem; font-weight: 800; letter-spacing: 0.03em; text-align: right; white-space: nowrap; }
.sunset-block-table th:first-child { text-align: left; }
.sunset-block-table td { padding: 1rem 1.35rem; text-align: right; border-top: 1px solid hsl(var(--sunset-border)); }
.sunset-block-table td:first-child { text-align: left; font-weight: 700; color: hsl(var(--sunset-ink)); }
.sunset-block-table tr:nth-child(even) td { background: hsl(210 46% 98%); }
.sunset-block-table tbody tr:hover td { background: hsl(var(--sunset-accent)); }
/* 탭·아코디언·CTA·인용 */
.sunset-block-tabs [role="tablist"] { display: flex; gap: 0.25rem; width: fit-content; max-width: 100%; overflow-x: auto; background: hsl(var(--sunset-card)); border-radius: 999px; box-shadow: 0 18px 36px -28px hsl(var(--sunset-shadow) / 0.5); padding: 0.35rem; }
.sunset-block-tabs [role="tab"] { padding: 0.65rem 1.35rem; border: 0; border-radius: 999px; background: transparent; color: hsl(var(--sunset-muted-foreground)); font-weight: 800; white-space: nowrap; cursor: pointer; }
.sunset-block-tabs [role="tab"][aria-selected="true"] { background: linear-gradient(90deg, hsl(174 72% 30%), hsl(var(--sunset-primary))); color: hsl(0 0% 100%); box-shadow: 0 12px 22px -14px hsl(var(--sunset-primary) / 0.75); }
.sunset-block-tabs [role="tabpanel"] { padding-top: 1.5rem; }
.sunset-block-accordion { background: hsl(var(--sunset-card)); border-radius: 1.6rem; box-shadow: 0 28px 52px -44px hsl(var(--sunset-shadow) / 0.5); padding-inline: 1.6rem; }
.sunset-block-accordion details { border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-block-accordion details:last-child { border-bottom: 0; }
.sunset-block-accordion summary { justify-content: flex-start; gap: 0.5rem; text-align: left; padding-block: 1.15rem; color: hsl(var(--sunset-ink)); font-weight: 800; cursor: pointer; }
.sunset-block-accordion summary::before { content: "Q "; color: hsl(var(--sunset-coral)); font-weight: 800; }
.sunset-block-accordion details[open] summary { color: hsl(var(--sunset-primary)); }
.sunset-block-cta { background: linear-gradient(122deg, hsl(174 72% 28%), hsl(var(--sunset-primary))); color: hsl(0 0% 100%); border-radius: 2rem; padding: 2.6rem; box-shadow: 0 34px 60px -40px hsl(var(--sunset-primary) / 0.65); }
.sunset-block-cta h3 { color: hsl(0 0% 100%); font-size: 1.55rem; font-weight: 800; letter-spacing: -0.02em; }
.sunset-block-cta p { color: hsl(199 90% 94%); line-height: 1.7; }
.sunset-block-cta a, .sunset-block-cta button { display: inline-flex; align-items: center; background: hsl(0 0% 100%); color: hsl(205 86% 30%); border: 0; border-radius: 999px; padding: 0.85rem 1.8rem; font-weight: 800; text-decoration: none; cursor: pointer; box-shadow: 0 16px 30px -18px hsl(222 46% 18% / 0.55); }
.sunset-block-quote { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-ink)); border-radius: 1.6rem; box-shadow: 0 28px 52px -44px hsl(var(--sunset-shadow) / 0.5); padding: 1.8rem 2.1rem; font-size: 1.28rem; font-weight: 700; line-height: 1.55; }
.sunset-block-quote figcaption { color: hsl(var(--sunset-muted-foreground)); font-size: 0.9rem; font-weight: 600; }
.sunset-block-list { line-height: 1.7; }
.sunset-block-list li { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-radius: 1rem; padding: 0.9rem 1.15rem; margin-bottom: 0.6rem; }
.sunset-block-list li::marker { color: hsl(var(--sunset-coral)); font-weight: 800; }
.sunset-block-image img, .sunset-block-gallery img { border-radius: 1.5rem; box-shadow: 0 24px 44px -32px hsl(var(--sunset-shadow) / 0.5); }
.sunset-block-divider { border: 0; width: 4.5rem; height: 6px; margin-inline: auto; border-radius: 999px; background: linear-gradient(90deg, hsl(174 72% 30%), hsl(var(--sunset-primary))); }
.sunset-block-code { background: hsl(var(--sunset-ink)); color: hsl(199 85% 90%); border-radius: 1.25rem; padding: 1.25rem 1.5rem; font-size: 0.85rem; overflow-x: auto; }
.sunset-block-file-download { background: hsl(var(--sunset-secondary)); border-radius: 1.25rem; padding: 1rem 1.25rem; }
.sunset-block-file-download a { display: inline-flex; background: hsl(var(--sunset-card)); color: hsl(var(--sunset-primary)); border-radius: 999px; padding: 0.48rem 1.05rem; font-weight: 800; text-decoration: none; }
.sunset-block-banner { background: linear-gradient(122deg, hsl(174 72% 28%), hsl(var(--sunset-primary))); color: hsl(0 0% 100%); border-radius: 2rem; padding: 2rem; }
.sunset-block-banner a { display: inline-flex; background: hsl(0 0% 100%); color: hsl(205 86% 30%); border-radius: 999px; padding: 0.55rem 1.2rem; font-weight: 800; text-decoration: none; }
.sunset-block-layout-row { gap: 1.5rem; }
.sunset-block-layout-row > * { min-width: 0; }
.sunset-screen-home .sunset-block-card { height: 100%; }
.sunset-region-popup { background: hsl(var(--sunset-popover)); color: hsl(var(--sunset-popover-foreground)); border: 0; border-radius: 1.75rem; box-shadow: 0 40px 72px -34px hsl(var(--sunset-shadow) / 0.55); padding: 2rem; }
.sunset-region-popup h2 { color: hsl(var(--sunset-ink)); }
.sunset-screen-not-found a, .sunset-screen-error a { background: linear-gradient(90deg, hsl(174 72% 30%), hsl(var(--sunset-primary))); color: hsl(0 0% 100%); border-radius: 999px; padding: 0.8rem 1.7rem; font-weight: 800; }
/* ── 푸터 ─────────────────────────────────────────────────── */
.sunset-region-footer { background: hsl(var(--sunset-ink)); color: hsl(210 42% 86%); border-radius: 2rem 2rem 0 0; margin-top: 2.5rem; }
.sunset-region-footer :is(a, p, span, li) { color: hsl(210 42% 86%); }
.sunset-region-footer a:hover { color: hsl(0 0% 100%); }
.sunset-region-footer > div > div:first-child { padding-block: 2.25rem 1.5rem; }
.sunset-region-footer > div > div:last-child { border-top-color: hsl(0 0% 100% / 0.16); padding-block: 1.15rem; font-size: 0.8rem; }
/* ── 반응형 ───────────────────────────────────────────────── */
@media (max-width: 1024px) {
  .sunset-region-quick-menu ul { grid-template-columns: repeat(3, 1fr); }
  .sunset-region-hero { padding: 2.25rem; }
  .sunset-region-hero > div { gap: 1.75rem; }
}
@media (max-width: 640px) {
  body { font-size: 15px; }
  .sunset-region-main > div { padding-top: 1.1rem; }
  .sunset-screen-home, .sunset-screen-landing, .sunset-screen-section-hub { gap: 1.35rem; }
  .sunset-region-hero { border-radius: 1.5rem; padding: 1.8rem 1.35rem; }
  .sunset-region-hero h1 { font-size: 2.05rem; }
  .sunset-region-hero div > p:nth-of-type(2) { font-size: 1.15rem; }
  .sunset-region-hero > div > div > ul { margin-top: 1.5rem; }
  .sunset-region-notice-panel { border-radius: 1.25rem; padding: 1.2rem 1.15rem; }
  .sunset-region-notice-panel li a span:first-child { white-space: normal; }
  .sunset-region-quick-menu { border-radius: 1.5rem; padding: 1.1rem; }
  .sunset-region-quick-menu ul { grid-template-columns: repeat(2, 1fr); gap: 0.7rem; }
  .sunset-region-quick-menu a { min-height: 7rem; border-radius: 1.2rem; padding: 1.05rem 0.7rem; }
  .sunset-region-stat-band { border-radius: 1.5rem; padding: 1.1rem; }
  .sunset-region-stat-band dd { font-size: 1.75rem; }
  .sunset-region-latest { border-radius: 1.5rem; padding: 1.25rem 1.15rem 0.6rem; }
  .sunset-region-latest img { display: none; }
  .sunset-region-section-header h2 { font-size: 1.32rem; }
  .sunset-region-cta-band { border-radius: 1.5rem; padding: 1.8rem 1.35rem; }
  .sunset-region-article { border-radius: 1.5rem; padding: 1.6rem 1.2rem; }
  .sunset-region-footer { border-radius: 1.5rem 1.5rem 0 0; }
  .sunset-screen-list, .sunset-screen-board, .sunset-screen-search, .sunset-screen-sitemap { border-radius: 1.5rem; padding: 1.25rem; }
  .sunset-block-heading { font-size: 1.28rem; }
  .sunset-block-card { border-radius: 1.3rem; padding: 1.3rem; }
  .sunset-block-quick-links { border-radius: 1.5rem; padding: 1.1rem; }
  .sunset-block-quick-links a { min-height: 6.25rem; border-radius: 1.2rem; }
  .sunset-block-stats { border-radius: 1.5rem; padding: 1.2rem; }
  .sunset-block-stats li > span:nth-child(2) { font-size: 1.55rem; }
  .sunset-block-notice-list { border-radius: 1.5rem; padding-inline: 1.1rem; }
  .sunset-block-notice-list a > span { white-space: normal; }
  .sunset-block-table { border-radius: 1.25rem; }
  .sunset-block-table th, .sunset-block-table td { padding: 0.8rem 0.85rem; }
  .sunset-block-cta { border-radius: 1.5rem; padding: 1.8rem 1.35rem; }
  .sunset-block-accordion { border-radius: 1.25rem; padding-inline: 1.15rem; }
}

@media (max-width: 640px) {
  .sunset-region-masthead { gap: 0.5rem; padding-block: 0.7rem; }
  .sunset-region-masthead > a:first-child { gap: 0.5rem; }
  .sunset-region-masthead > a:first-child span span { font-size: 1.18rem; }
  .sunset-region-masthead summary { padding-inline: 0.85rem; }
}

.sunset-block-accordion summary > span:last-child { margin-left: auto; }
@media (min-width: 1024px) {
  .sunset-region-latest > div:last-child { display: grid; grid-template-columns: 1fr 1fr; column-gap: 2.25rem; }
}
@media (max-width: 640px) {
  .sunset-block-stats li > span:nth-child(2) { font-size: 1.4rem; }
}

.sunset-region-hero aside a { display: block; }
.sunset-region-hero aside a:hover { text-decoration: underline; text-underline-offset: 3px; }
.sunset-region-hero a.bg-foreground { color: hsl(205 85% 30%); }
.sunset-region-header input { background: transparent; border: 0; box-shadow: none; }
.sunset-block-stats li > span:nth-of-type(2), .sunset-block-stats :is(strong, b, dd) { font-size: 1.75rem; letter-spacing: -0.04em; }
`,
  },
];
