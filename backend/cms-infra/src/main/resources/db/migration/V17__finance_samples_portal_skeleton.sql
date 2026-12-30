-- V17 금융형 샘플 포털 골격 교체.
--
-- 프리미엄 금융 포털형은 흰 헤더·텍스트 GNB·크림색 히어로 밴드·옐로
-- 포인트로, 디지털 뱅킹형은 흰 헤더·텍스트 GNB·블루 히어로 카드로
-- 대형 금융 사이트의 실제 레이아웃 구성을 재현한다. 운영자가 수정한
-- 샘플(version > 6)은 덮어쓰지 않는다. 관리자 샘플(sample-themes.ts)과
-- 이름·설명·CSS 본문이 글자까지 같아야 하며 CI 키 검사가 대조한다.

WITH sample(name, description, css_body) AS (
    VALUES
        ('프리미엄 금융 포털형', '흰 헤더와 텍스트 GNB, 크림색 히어로 밴드와 겹치는 빠른 메뉴 바, 옐로 포인트 카드까지 대형 금융 포털 골격을 CSS만으로 재현한 디자인입니다.', $css$/* SUNSET CMS 샘플 테마 — 프리미엄 금융 포털형
   밝은 배경, 둥근 카드, 넉넉한 여백과 부드러운 타이포로 대형 금융
   사이트의 골격을 CSS만으로 재현합니다. 밝은 헤더와 알약 메뉴, 연한
   히어로와 최신 소식 카드, 빠른 메뉴 타일, 지표·공지 카드까지 같은
   HTML이 전혀 다른 금융 사이트처럼 보입니다. */
:root {
  --sunset-background: 216 40% 97%;
  --sunset-foreground: 222 38% 16%;
  --sunset-card: 0 0% 100%;
  --sunset-card-foreground: 222 38% 16%;
  --sunset-popover: 0 0% 100%;
  --sunset-popover-foreground: 222 38% 16%;
  --sunset-primary: 217 82% 48%;
  --sunset-primary-foreground: 0 0% 100%;
  --sunset-secondary: 214 78% 93%;
  --sunset-secondary-foreground: 224 55% 20%;
  --sunset-muted: 216 36% 94%;
  --sunset-muted-foreground: 218 16% 42%;
  --sunset-accent: 38 86% 92%;
  --sunset-accent-foreground: 36 62% 26%;
  --sunset-destructive: 4 68% 42%;
  --sunset-destructive-foreground: 0 0% 100%;
  --sunset-border: 216 32% 90%;
  --sunset-input: 214 24% 74%;
  --sunset-ring: 221 84% 44%;
  --sunset-radius: 1.25rem;
  --sunset-ink: 222 38% 18%;
  --sunset-ink-2: 218 42% 28%;
  --sunset-amber: 36 92% 50%;
  --sunset-coral: 221 84% 46%;
  --sunset-paper: 216 40% 97%;
  --sunset-shadow: 224 52% 16%;
  --sunset-article-link: 221 84% 35%;
  --sunset-article-accent: 36 86% 34%;
  --sunset-article-ink: 224 58% 13%;
  --sunset-font-sans: "Pretendard Variable", Pretendard, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif;
  --sunset-content-width: 1200px;
  --sunset-article-width: 1020px;
}
body { background: hsl(var(--sunset-paper)); color: hsl(var(--sunset-foreground)); font-size: 16px; line-height: 1.6; letter-spacing: -0.012em; }
::selection { background: hsl(var(--sunset-amber)); color: hsl(var(--sunset-ink)); }
:focus-visible { outline: 3px solid hsl(var(--sunset-ring)); outline-offset: 2px; }
/* ── 헤더: 밝은 유틸리티 바 ─────────────────────────────── */
.sunset-region-header { background: hsl(var(--sunset-card) / 0.97); box-shadow: 0 18px 42px -34px hsl(var(--sunset-shadow) / 0.42); }
.sunset-region-utility { background: hsl(var(--sunset-muted)); color: hsl(var(--sunset-muted-foreground)); border-bottom: 0; font-size: 12.5px; }
.sunset-region-utility > div { height: 2.125rem; }
.sunset-region-utility nav { gap: 0; }
.sunset-region-utility a { min-height: 2.125rem; padding-inline: 0.8rem; color: hsl(var(--sunset-muted-foreground)); font-weight: 550; }
.sunset-region-utility a:hover { color: hsl(var(--sunset-primary)); background: hsl(var(--sunset-card)); }
.sunset-region-utility a[aria-current] { color: hsl(var(--sunset-primary)); font-weight: 750; }
.sunset-region-utility nav > span { background: hsl(var(--sunset-border)); }
.sunset-region-utility button { color: hsl(var(--sunset-muted-foreground)); }
.sunset-region-utility button[aria-pressed="true"], .sunset-region-utility button[aria-current] { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); }
/* ── 헤더: 마스헤드(로고·통합검색) ────────────────────────── */
.sunset-region-masthead { padding-block: 1.35rem; }
.sunset-region-masthead > a:first-child span span { color: hsl(var(--sunset-ink)); font-size: 1.6rem; font-weight: 780; letter-spacing: -0.035em; }
.sunset-region-masthead form label { height: 3.25rem; border: 1px solid transparent; border-radius: 999px; background: hsl(var(--sunset-muted)); overflow: hidden; }
.sunset-region-masthead form input { width: 17rem; padding-inline: 1.15rem; font-size: 0.9rem; color: hsl(var(--sunset-foreground)); background: transparent; border: 0; }
.sunset-region-masthead form input::placeholder { color: hsl(var(--sunset-muted-foreground)); }
.sunset-region-masthead form button { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); border-radius: 999px; margin: 0.3rem; padding-inline: 1.45rem; font-weight: 750; }
.sunset-region-masthead form button:hover { background: hsl(var(--sunset-ink-2)); color: hsl(0 0% 100%); }
/* ── GNB: 밝은 알약 메뉴 ──────────────────────────────────── */
.sunset-region-header > div:last-child { background: hsl(var(--sunset-card)); border-block: 0; }
.sunset-region-gnb { gap: 0.35rem; padding-block: 0.7rem; font-size: 1.02rem; }
.sunset-region-gnb > span > a { height: 3rem; padding-inline: 1.45rem; border-radius: 999px; color: hsl(var(--sunset-muted-foreground)); font-weight: 700; letter-spacing: -0.015em; }
.sunset-region-gnb > span > a:hover { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); }
.sunset-region-gnb > span > a[aria-current] { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); box-shadow: 0 14px 26px -16px hsl(var(--sunset-primary) / 0.8); }
.sunset-region-gnb > span > a span { color: hsl(var(--sunset-amber)); }
.sunset-region-gnb > span:last-child > a { background: hsl(var(--sunset-accent)); color: hsl(var(--sunset-accent-foreground)); }
/* ── 메가메뉴: 전체 메뉴 패널 ─────────────────────────────── */
.sunset-region-megamenu { background: hsl(var(--sunset-card)); border: 1px solid hsl(var(--sunset-border)); border-radius: 0 0 2rem 2rem; box-shadow: 0 40px 64px -38px hsl(var(--sunset-shadow) / 0.45); }
.sunset-region-megamenu > div { padding-block: 2rem 2.25rem; }
.sunset-region-megamenu > div > a { min-height: 2.5rem; color: hsl(var(--sunset-ink)); font-size: 1.3rem; font-weight: 780; padding-bottom: 0.5rem; }
.sunset-region-megamenu > div > ul { margin-top: 1.25rem; gap: 1rem; }
.sunset-region-megamenu > div > ul > li { background: hsl(var(--sunset-muted)); border-radius: 1.5rem; padding: 1.25rem 1.3rem; }

.sunset-region-megamenu > div > ul > li > a { min-height: 2.25rem; color: hsl(var(--sunset-ink)); font-size: 0.98rem; font-weight: 800; }
.sunset-region-megamenu > div > ul > li > a:hover { color: hsl(var(--sunset-primary)); text-decoration: none; }
.sunset-region-megamenu li li a { min-height: 2.15rem; padding-inline: 0.7rem; margin-inline: -0.7rem; border-radius: 999px; color: hsl(var(--sunset-muted-foreground)); font-size: 0.92rem; }
.sunset-region-megamenu li li a:hover { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-primary)); font-weight: 700; }
.sunset-region-megamenu a[aria-current] { color: hsl(var(--sunset-primary)); font-weight: 800; }
.sunset-region-lnb { font-size: 0.9rem; }
.sunset-region-header .sunset-region-lnb a { color: hsl(var(--sunset-foreground)); }
/* ── 본문 골격 ────────────────────────────────────────────── */
.sunset-region-main { background: hsl(var(--sunset-paper)); }
.sunset-region-main > div { padding-top: 2.25rem; padding-bottom: 5rem; }
.sunset-screen-home, .sunset-screen-landing, .sunset-screen-section-hub { display: flex; flex-direction: column; gap: 3rem; }
.sunset-screen-home > *, .sunset-screen-landing > *, .sunset-screen-section-hub > * { margin-top: 0 !important; }
.sunset-region-banner { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-ink)); border-radius: 1.5rem; box-shadow: 0 20px 40px -32px hsl(var(--sunset-shadow) / 0.45); padding: 1.1rem 1.5rem; font-weight: 700; }
/* ── 히어로: 밝은 금융 메인 카드 + 최신 소식 카드 ─────────── */
.sunset-region-hero { position: relative; overflow: hidden; background: radial-gradient(36rem 22rem at 92% -28%, hsl(214 90% 82% / 0.75), transparent 62%), radial-gradient(24rem 18rem at -8% 118%, hsl(38 92% 82% / 0.8), transparent 60%), linear-gradient(118deg, hsl(214 82% 94%) 0%, hsl(0 0% 100%) 55%, hsl(38 88% 94%) 118%); color: hsl(var(--sunset-ink)); border-radius: 2.25rem; padding: 3rem 3.25rem; box-shadow: 0 36px 68px -44px hsl(var(--sunset-shadow) / 0.5); }
.sunset-region-hero > div { gap: 3.25rem; }
.sunset-region-hero p:first-child { color: hsl(var(--sunset-primary)); font-size: 0.8rem; font-weight: 800; letter-spacing: 0.17em; }
.sunset-region-hero h1 { margin-top: 0.75rem; color: hsl(var(--sunset-ink)); font-size: clamp(2.5rem, 4.4vw, 3.55rem); font-weight: 800; line-height: 1.08; letter-spacing: -0.04em; }
.sunset-region-hero h2, .sunset-region-hero h3 { color: hsl(var(--sunset-ink)); }
.sunset-region-hero div > p:nth-of-type(2) { margin-top: 1.2rem; max-width: 35rem; color: hsl(var(--sunset-ink)); font-size: 1.42rem; font-weight: 720; line-height: 1.48; letter-spacing: -0.025em; }
.sunset-region-hero div > p:nth-of-type(3) { margin-top: 0.85rem; max-width: 33rem; color: hsl(var(--sunset-muted-foreground)); font-size: 1.02rem; line-height: 1.72; }
.sunset-region-hero p, .sunset-region-hero li { color: hsl(var(--sunset-muted-foreground)); }
.sunset-region-hero div > div { margin-top: 2rem; gap: 0.8rem; }
.sunset-region-hero a { display: inline-flex; align-items: center; justify-content: center; min-height: 3.4rem; background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); border-radius: 999px; padding: 0.85rem 1.9rem; font-weight: 780; text-decoration: none; box-shadow: 0 18px 32px -18px hsl(var(--sunset-primary) / 0.75); }
.sunset-region-hero a:hover { background: hsl(var(--sunset-ink-2)); color: hsl(0 0% 100%); }
.sunset-region-hero div > div > a + a { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-ink)); border: 1px solid hsl(var(--sunset-border)); box-shadow: none; text-decoration: none; }
.sunset-region-hero div > div > a + a:hover { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); }
.sunset-region-hero > div > div > ul { margin-top: 2rem; border-top: 1px solid hsl(var(--sunset-border)); padding-top: 1.15rem; gap: 0.55rem 1.9rem; font-size: 0.9rem; }
.sunset-region-hero > div > div > ul li::before { content: "✓ "; color: hsl(var(--sunset-primary)); font-weight: 800; }
.sunset-region-notice-panel { align-self: stretch; display: flex; flex-direction: column; background: hsl(var(--sunset-card)); color: hsl(var(--sunset-card-foreground)); border-radius: 1.75rem; padding: 1.7rem 1.8rem; box-shadow: 0 30px 52px -34px hsl(var(--sunset-shadow) / 0.5); }
.sunset-region-hero aside { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-card-foreground)); border-radius: 1.75rem; padding: 1.7rem 1.8rem; }
.sunset-region-notice-panel > div:first-of-type { border-bottom: 1px solid hsl(var(--sunset-border)); padding-bottom: 0.8rem; }
.sunset-region-notice-panel h2 { color: hsl(var(--sunset-ink)); font-size: 1.12rem; font-weight: 780; }
.sunset-region-notice-panel > div:first-of-type a { min-height: 2rem; background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); border-radius: 999px; padding: 0.3rem 0.9rem; font-size: 0.82rem; font-weight: 750; box-shadow: none; }
.sunset-region-notice-panel li { border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-region-notice-panel li:last-child { border-bottom: 0; }
.sunset-region-notice-panel li a { display: flex; align-items: center; justify-content: space-between; gap: 1rem; min-height: 3.35rem; padding: 0.85rem 0.7rem; margin-inline: -0.7rem; background: transparent; color: hsl(var(--sunset-foreground)); border-radius: 1rem; font-size: 0.96rem; font-weight: 620; box-shadow: none; }
.sunset-region-notice-panel li a:hover { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); }
.sunset-region-notice-panel li a span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sunset-region-notice-panel li a span:last-child { flex-shrink: 0; width: fit-content; margin-top: 0.35rem; background: hsl(var(--sunset-muted)); color: hsl(var(--sunset-muted-foreground)); border-radius: 999px; padding: 0.2rem 0.7rem; font-size: 0.76rem; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.sunset-region-notice-panel > a:last-child { min-height: 2.8rem; margin-top: 1rem; background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); border-radius: 999px; padding: 0.65rem 1.25rem; font-size: 0.88rem; box-shadow: none; }
.sunset-region-notice-panel > a:last-child:hover { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); }
.sunset-region-notice-panel > a:last-child { margin-top: auto; }
.sunset-region-notice-panel ul { margin-bottom: 1.1rem; }
/* ── 섹션 제목 ────────────────────────────────────────────── */
.sunset-region-section-header { align-items: center; padding-bottom: 0; margin-bottom: 1.4rem; }
.sunset-region-section-header h2 { color: hsl(var(--sunset-ink)); font-size: 1.65rem; font-weight: 780; letter-spacing: -0.03em; }

.sunset-region-section-header p { margin-top: 0.3rem; font-size: 0.88rem; }
.sunset-region-section-header > a { min-height: 2.6rem; border-radius: 999px; padding-inline: 1.1rem; background: hsl(var(--sunset-card)); color: hsl(var(--sunset-primary)); font-size: 0.86rem; font-weight: 750; text-decoration: none; box-shadow: 0 14px 28px -20px hsl(var(--sunset-shadow) / 0.5); }
.sunset-region-section-header > a:hover { border-color: hsl(var(--sunset-primary)); color: hsl(var(--sunset-primary)); text-decoration: none; }
/* ── 빠른 메뉴: 타일 격자 ─────────────────────────────────── */
.sunset-region-quick-menu ul { display: grid; grid-template-columns: repeat(5, 1fr); gap: 1.1rem; border-top: 0; counter-reset: sunset-quick; }
.sunset-region-quick-menu li { border-bottom: 0; counter-increment: sunset-quick; }
.sunset-region-quick-menu a { position: relative; display: flex; flex-direction: column; align-items: flex-start; justify-content: flex-start; gap: 0.65rem; height: 100%; min-height: 9.25rem; padding: 1.6rem 1.45rem; background: hsl(var(--sunset-card)); border-radius: 1.75rem; box-shadow: 0 28px 48px -38px hsl(var(--sunset-shadow) / 0.5); text-decoration: none; transition: transform 0.18s ease, box-shadow 0.18s ease; }
.sunset-region-quick-menu a::before { content: counter(sunset-quick, decimal-leading-zero); display: inline-flex; align-items: center; justify-content: center; width: 3.25rem; height: 3.25rem; border-radius: 50%; background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); font-size: 0.9rem; font-weight: 800; font-variant-numeric: tabular-nums; }
.sunset-region-quick-menu a:hover { box-shadow: 0 34px 54px -38px hsl(var(--sunset-primary) / 0.55); transform: translateY(-4px); }
.sunset-region-quick-menu a:hover::before { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); }
.sunset-region-quick-menu a span:first-child { color: hsl(var(--sunset-ink)); font-size: 1.14rem; font-weight: 780; }
.sunset-region-quick-menu a span:last-child { max-width: none; color: hsl(var(--sunset-muted-foreground)); font-size: 0.9rem; line-height: 1.58; text-align: left; }
/* ── 지표 카드 ────────────────────────────────────────────── */
.sunset-region-stat-band { background: hsl(var(--sunset-card)); border: 0; border-radius: 2rem; box-shadow: 0 30px 54px -42px hsl(var(--sunset-shadow) / 0.5); padding: 1.75rem; }
.sunset-region-stat-band dl { gap: 1.1rem; }
.sunset-region-stat-band dl > div { background: hsl(var(--sunset-muted)); border: 0; border-radius: 1.5rem; padding: 1.5rem 1.55rem; }
.sunset-region-stat-band dd { color: hsl(var(--sunset-primary)); font-size: 2.45rem; font-weight: 800; letter-spacing: -0.035em; font-variant-numeric: tabular-nums; }
.sunset-region-stat-band dt { margin-top: 0.4rem; color: hsl(var(--sunset-muted-foreground)); font-size: 0.92rem; font-weight: 620; }
/* ── 최신 콘텐츠: 공지형 목록 카드 ────────────────────────── */
.sunset-region-latest { background: hsl(var(--sunset-card)); border-radius: 2rem; padding: 2rem 2.1rem 1rem; box-shadow: 0 30px 54px -42px hsl(var(--sunset-shadow) / 0.5); }
.sunset-region-latest > div:last-child > a { align-items: center; gap: 1.35rem; padding: 1.1rem 0.85rem; margin-inline: -0.85rem; border-bottom: 1px solid hsl(var(--sunset-border)); border-radius: 1.25rem; }
.sunset-region-latest > div:last-child > a:hover { background: hsl(var(--sunset-secondary)); }
.sunset-region-latest > div:last-child > a > span:first-child > span:first-child { display: inline-block; background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); border-radius: 999px; padding: 0.18rem 0.65rem; font-size: 0.72rem; font-weight: 800; letter-spacing: 0.02em; }
.sunset-region-latest > div:last-child > a > span:first-child > span:nth-child(2) { margin-top: 0.35rem; color: hsl(var(--sunset-ink)); font-size: 1.02rem; font-weight: 700; }
.sunset-region-latest > div:last-child > a:hover > span:first-child > span:nth-child(2) { color: hsl(var(--sunset-primary)); }
.sunset-region-latest > div:last-child > a > span:first-child > span:nth-child(3) { margin-top: 0.25rem; font-size: 0.86rem; line-height: 1.55; }
.sunset-region-latest > div:last-child > a > span:first-child > span:last-child { margin-top: 0.35rem; font-size: 0.78rem; font-variant-numeric: tabular-nums; }
.sunset-region-latest img { width: 8rem; border-radius: 1.25rem; }
/* ── 기능 소개: 상품 카드 ─────────────────────────────────── */
.sunset-region-features > div, .sunset-region-features { counter-reset: sunset-feature; }
.sunset-region-features article, .sunset-region-features > div > article { counter-increment: sunset-feature; display: flex; flex-direction: column; height: 100%; background: hsl(var(--sunset-card)); border-radius: 1.75rem; padding: 1.85rem 1.65rem; box-shadow: 0 28px 48px -38px hsl(var(--sunset-shadow) / 0.5); transition: transform 0.18s ease; }
.sunset-region-features article::before { content: counter(sunset-feature, decimal-leading-zero); display: inline-flex; align-items: center; justify-content: center; width: 2.9rem; height: 2.9rem; border-radius: 50%; background: hsl(var(--sunset-accent)); color: hsl(var(--sunset-accent-foreground)); font-size: 0.9rem; font-weight: 800; }
.sunset-region-features article:hover { transform: translateY(-4px); }
.sunset-region-features h3 { margin-top: 1rem; color: hsl(var(--sunset-ink)); font-size: 1.05rem; font-weight: 800; }
.sunset-region-features p { margin-top: 0.45rem; font-size: 0.88rem; line-height: 1.62; }
.sunset-region-features article > a { align-self: flex-start; margin-top: auto; background: hsl(var(--sunset-secondary)); border-radius: 999px; padding: 0.55rem 1.1rem; color: hsl(var(--sunset-primary)); font-size: 0.87rem; font-weight: 780; text-decoration: none; }
.sunset-region-features article > a::after { content: " →"; color: hsl(var(--sunset-article-accent)); }
/* ── CTA 밴드 ─────────────────────────────────────────────── */
.sunset-region-cta-band { background: linear-gradient(118deg, hsl(214 82% 93%), hsl(38 88% 93%)); color: hsl(var(--sunset-ink)); border-radius: 2rem; padding: 2.75rem 3rem; box-shadow: 0 30px 54px -42px hsl(var(--sunset-shadow) / 0.5); }
.sunset-region-cta-band p { color: hsl(var(--sunset-muted-foreground)); }
.sunset-region-cta-band h2 { color: hsl(var(--sunset-ink)); font-size: 1.85rem; font-weight: 780; letter-spacing: -0.03em; }
.sunset-region-cta-band a { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); border-radius: 999px; padding: 0.85rem 1.8rem; font-weight: 780; }
/* ── 목록·게시판·검색 화면 ────────────────────────────────── */
.sunset-screen-list, .sunset-screen-board, .sunset-screen-search, .sunset-screen-sitemap { background: hsl(var(--sunset-card)); border-radius: 2rem; padding: 2.25rem; box-shadow: 0 30px 54px -44px hsl(var(--sunset-shadow) / 0.5); }
.sunset-screen-list h1, .sunset-screen-board h1, .sunset-screen-search h1, .sunset-screen-sitemap h1 { color: hsl(var(--sunset-ink)); font-size: 1.8rem; font-weight: 800; letter-spacing: -0.03em; }
.sunset-screen-list a, .sunset-screen-board a { font-size: 0.95rem; }
.sunset-screen-card-list article, .sunset-screen-gallery-list article { background: hsl(var(--sunset-card)); border-radius: 1.75rem; box-shadow: 0 28px 48px -38px hsl(var(--sunset-shadow) / 0.5); }
.sunset-region-breadcrumb { font-size: 0.83rem; color: hsl(var(--sunset-muted-foreground)); margin-bottom: 0.9rem; }
.sunset-region-breadcrumb a { color: hsl(var(--sunset-muted-foreground)); }
.sunset-region-breadcrumb [aria-current] { color: hsl(var(--sunset-ink)); font-weight: 700; }
/* ── 게시물 ───────────────────────────────────────────────── */
.sunset-region-article { background: hsl(var(--sunset-card)); border-radius: 2rem; padding: 2.9rem 3rem; box-shadow: 0 32px 58px -44px hsl(var(--sunset-shadow) / 0.5); }
.sunset-region-article h1 { color: hsl(var(--sunset-article-ink)); font-size: clamp(1.8rem, 3.4vw, 2.4rem); font-weight: 800; line-height: 1.25; letter-spacing: -0.03em; }
.sunset-region-article h2 { color: hsl(var(--sunset-article-ink)); font-weight: 800; }
.sunset-region-article a { color: hsl(var(--sunset-article-link)); text-underline-offset: 3px; }
/* ── 블록 공통 ────────────────────────────────────────────── */
.sunset-block-heading { color: hsl(var(--sunset-ink)); font-size: 1.5rem; font-weight: 780; letter-spacing: -0.028em; }
.sunset-block-rich-text { font-size: 1.02rem; line-height: 1.85; }
.sunset-block-rich-text strong { color: hsl(var(--sunset-ink)); }
.sunset-block-card { background: hsl(var(--sunset-muted)); color: hsl(var(--sunset-card-foreground)); border-radius: 1.75rem; padding: 1.85rem; transition: transform 0.18s ease; }
.sunset-block-card:hover { transform: translateY(-4px); }
.sunset-block-card h3 { color: hsl(var(--sunset-ink)); font-size: 1.05rem; font-weight: 800; }
.sunset-block-card p { color: hsl(var(--sunset-muted-foreground)); font-size: 0.9rem; line-height: 1.62; }
.sunset-block-card a { display: inline-flex; background: hsl(var(--sunset-card)); color: hsl(var(--sunset-primary)); border-radius: 999px; padding: 0.52rem 1.1rem; font-weight: 780; text-decoration: none; }
.sunset-block-card a::after { content: " →"; color: hsl(var(--sunset-article-accent)); }
/* 빠른 메뉴 블록 */
.sunset-block-quick-links { background: hsl(var(--sunset-muted)); border-radius: 2rem; padding: 1.75rem; }
.sunset-block-quick-links > h3 { color: hsl(var(--sunset-ink)); font-size: 1.08rem; font-weight: 800; margin-bottom: 0.9rem; }
.sunset-block-quick-links ul { gap: 1rem; list-style: none; margin: 0; padding: 0; counter-reset: sunset-tile; }
.sunset-block-quick-links li { min-width: 0; counter-increment: sunset-tile; }
.sunset-block-quick-links a, .sunset-block-quick-links li > div { display: grid; grid-template-columns: 2.6rem 1fr; column-gap: 0.85rem; align-items: center; height: 100%; min-height: 6.75rem; padding: 1.3rem 1.25rem; background: hsl(var(--sunset-card)); border-radius: 1.5rem; box-shadow: 0 22px 38px -32px hsl(var(--sunset-shadow) / 0.5); color: hsl(var(--sunset-ink)); text-decoration: none; }
.sunset-block-quick-links a::before, .sunset-block-quick-links li > div::before { content: counter(sunset-tile, decimal-leading-zero); grid-row: 1 / span 2; display: inline-flex; align-items: center; justify-content: center; width: 2.6rem; height: 2.6rem; border-radius: 50%; background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); font-size: 0.85rem; font-weight: 800; }
.sunset-block-quick-links a:hover { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); }
.sunset-block-quick-links a:hover::before { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); }
.sunset-block-quick-links a > span:first-of-type, .sunset-block-quick-links li > div > span:first-of-type { font-size: 1rem; font-weight: 800; }
.sunset-block-quick-links a > span:first-of-type span:last-child { display: none; }
.sunset-block-quick-links a > span:last-of-type, .sunset-block-quick-links li > div > span:last-of-type { margin-top: 0.15rem; color: hsl(var(--sunset-muted-foreground)); font-size: 0.83rem; line-height: 1.5; }
.sunset-block-quick-links a:hover > span:last-of-type { color: hsl(var(--sunset-muted-foreground)); }
/* 지표 카드 블록 */
.sunset-block-stats { background: hsl(var(--sunset-muted)); border-radius: 2rem; padding: 1.85rem; color: hsl(var(--sunset-ink)); }
.sunset-block-stats > h3 { color: hsl(var(--sunset-ink)); font-size: 1.18rem; font-weight: 780; margin-bottom: 1.15rem; }
.sunset-block-stats ul { gap: 1rem; list-style: none; margin: 0; padding: 0; }
.sunset-block-stats li { background: hsl(var(--sunset-card)); border-radius: 1.5rem; padding: 1.4rem 1.45rem; min-width: 0; box-shadow: 0 22px 38px -32px hsl(var(--sunset-shadow) / 0.5); }
.sunset-block-stats li > span:first-child { color: hsl(var(--sunset-muted-foreground)); font-size: 0.88rem; font-weight: 620; }
.sunset-block-stats li > span:nth-child(2) { display: block; margin-top: 0.35rem; color: hsl(var(--sunset-primary)); font-size: 2.05rem; font-weight: 800; line-height: 1.15; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
.sunset-block-stats li > span:last-child { display: block; margin-top: 0.4rem; color: hsl(var(--sunset-muted-foreground)); font-size: 0.85rem; }
/* 공지 목록 블록 */
.sunset-block-notice-list { background: hsl(var(--sunset-muted)); border-radius: 2rem; padding: 1.6rem 1.8rem 0.8rem; }
.sunset-block-notice-list > h3 { color: hsl(var(--sunset-ink)); font-size: 1.08rem; font-weight: 800; margin-bottom: 0.55rem; }
.sunset-block-notice-list ul { list-style: none; margin: 0; padding: 0; }
.sunset-block-notice-list li { border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-block-notice-list li:last-child { border-bottom: 0; }
.sunset-block-notice-list a, .sunset-block-notice-list li > div { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; min-height: 3.35rem; padding: 0.85rem 0.75rem; margin-inline: -0.75rem; border-radius: 1rem; color: hsl(var(--sunset-foreground)); font-size: 0.93rem; font-weight: 600; text-decoration: none; }
.sunset-block-notice-list a::before { content: "공지"; flex-shrink: 0; background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); border-radius: 999px; padding: 0.2rem 0.65rem; font-size: 0.72rem; font-weight: 800; }
.sunset-block-notice-list a > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sunset-block-notice-list a:hover { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-primary)); }
.sunset-block-notice-list time, .sunset-block-notice-list small { color: hsl(var(--sunset-muted-foreground)); font-size: 0.82rem; font-weight: 500; font-variant-numeric: tabular-nums; white-space: nowrap; }
/* 금리표 같은 표 */
.sunset-block-table { background: hsl(var(--sunset-card)); border-radius: 1.75rem; box-shadow: 0 28px 48px -40px hsl(var(--sunset-shadow) / 0.5); overflow: hidden; }
.sunset-block-table > h3 { color: hsl(var(--sunset-ink)); font-size: 1.05rem; font-weight: 800; padding: 1.1rem 1.25rem 0.35rem; }
.sunset-block-table table { border-collapse: collapse; font-size: 0.92rem; font-variant-numeric: tabular-nums; }
.sunset-block-table th { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-secondary-foreground)); padding: 1rem 1.35rem; font-size: 0.85rem; font-weight: 780; text-align: right; white-space: nowrap; }
.sunset-block-table th:first-child { text-align: left; }
.sunset-block-table td { padding: 1.05rem 1.35rem; text-align: right; border-top: 1px solid hsl(var(--sunset-border)); }
.sunset-block-table td:first-child { text-align: left; font-weight: 700; color: hsl(var(--sunset-ink)); }
.sunset-block-table tr:nth-child(even) td { background: hsl(var(--sunset-muted)); }
.sunset-block-table tbody tr:hover td { background: hsl(var(--sunset-accent)); }
/* 탭·아코디언·CTA·인용 */
.sunset-block-tabs [role="tablist"] { display: flex; flex-wrap: wrap; gap: 0.25rem; width: fit-content; max-width: 100%; background: hsl(var(--sunset-muted)); border-radius: 999px; padding: 0.35rem; }
.sunset-block-tabs [role="tab"] { padding: 0.7rem 1.4rem; color: hsl(var(--sunset-muted-foreground)); font-weight: 750; background: transparent; border: 0; border-radius: 999px; cursor: pointer; }
.sunset-block-tabs [role="tab"]:hover { color: hsl(var(--sunset-primary)); }
.sunset-block-tabs [role="tab"][aria-selected="true"] { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); box-shadow: 0 14px 26px -16px hsl(var(--sunset-primary) / 0.8); }
.sunset-block-tabs [role="tabpanel"] { padding-top: 1.25rem; }
.sunset-block-accordion { background: hsl(var(--sunset-muted)); border-radius: 1.75rem; padding-inline: 1.7rem; }
.sunset-block-accordion details { border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-block-accordion details:last-child { border-bottom: 0; }
.sunset-block-accordion summary { justify-content: flex-start; gap: 0.5rem; text-align: left; padding-block: 1.2rem; color: hsl(var(--sunset-ink)); font-weight: 750; cursor: pointer; }
.sunset-block-accordion summary::before { content: "Q "; color: hsl(var(--sunset-primary)); font-weight: 800; }
.sunset-block-accordion details[open] summary { color: hsl(var(--sunset-primary)); }
.sunset-block-cta { background: linear-gradient(118deg, hsl(214 82% 93%), hsl(38 88% 93%)); color: hsl(var(--sunset-ink)); border-radius: 2rem; padding: 2.6rem 2.8rem; }
.sunset-block-cta h3 { color: hsl(var(--sunset-ink)); font-size: 1.55rem; font-weight: 780; letter-spacing: -0.028em; }
.sunset-block-cta p { color: hsl(var(--sunset-muted-foreground)); line-height: 1.7; }
.sunset-block-cta a, .sunset-block-cta button { display: inline-flex; align-items: center; background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); border: 0; border-radius: 999px; padding: 0.9rem 1.9rem; font-weight: 780; text-decoration: none; cursor: pointer; }
.sunset-block-quote { background: hsl(var(--sunset-accent)); color: hsl(var(--sunset-ink)); border-radius: 1.75rem; padding: 2rem 2.25rem; font-size: 1.3rem; font-weight: 700; line-height: 1.58; }
.sunset-block-list { line-height: 1.7; }
.sunset-block-list li { background: hsl(var(--sunset-muted)); border-radius: 1.1rem; padding: 0.95rem 1.2rem; margin-bottom: 0.65rem; }
.sunset-block-list li::marker { color: hsl(var(--sunset-article-accent)); font-weight: 800; }
.sunset-block-image img, .sunset-block-gallery img { border-radius: 1.5rem; }
.sunset-block-divider { border: 0; width: 4.5rem; height: 6px; margin-inline: auto; border-radius: 999px; background: linear-gradient(90deg, hsl(var(--sunset-primary)), hsl(var(--sunset-amber))); }
.sunset-block-code { background: hsl(222 38% 20%); color: hsl(214 80% 92%); border-radius: 1.5rem; padding: 1.35rem 1.6rem; font-size: 0.87rem; overflow-x: auto; }
.sunset-block-file-download { background: hsl(var(--sunset-secondary)); border-radius: 1.5rem; padding: 1.15rem 1.35rem; }
.sunset-block-file-download a { color: hsl(var(--sunset-primary)); font-weight: 800; }
.sunset-block-banner { background: linear-gradient(118deg, hsl(214 82% 93%), hsl(38 88% 93%)); color: hsl(var(--sunset-ink)); border-radius: 2rem; padding: 2.2rem; }
.sunset-block-banner a { display: inline-flex; background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); border-radius: 999px; padding: 0.6rem 1.3rem; font-weight: 780; text-decoration: none; }
.sunset-block-layout-row { gap: 1.5rem; }
.sunset-block-layout-row > * { min-width: 0; }
.sunset-screen-home .sunset-block-card { height: 100%; }
.sunset-region-popup { background: hsl(var(--sunset-popover)); color: hsl(var(--sunset-popover-foreground)); border-radius: 2rem; box-shadow: 0 40px 72px -36px hsl(var(--sunset-shadow) / 0.5); padding: 2.2rem; }
.sunset-region-popup h2 { color: hsl(var(--sunset-ink)); }
.sunset-screen-not-found a, .sunset-screen-error a { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); border-radius: 999px; padding: 0.85rem 1.8rem; font-weight: 780; }
/* ── 푸터 ─────────────────────────────────────────────────── */
.sunset-region-footer { background: hsl(var(--sunset-muted)); color: hsl(var(--sunset-muted-foreground)); border-radius: 2.25rem 2.25rem 0 0; margin-top: 3rem; font-size: 0.9rem; }
.sunset-region-footer :is(a, p, span, li) { color: hsl(var(--sunset-muted-foreground)); }
.sunset-region-footer a:hover { color: hsl(var(--sunset-primary)); }
.sunset-region-footer > div > div:first-child { padding-block: 2rem 1.5rem; }
.sunset-region-footer > div > div:last-child { border-top-color: hsl(var(--sunset-border)); padding-block: 1.1rem; font-size: 0.78rem; }
/* ── 반응형 ───────────────────────────────────────────────── */
@media (max-width: 1024px) {
  .sunset-region-quick-menu ul { grid-template-columns: repeat(3, 1fr); }
  .sunset-region-hero { padding: 2.4rem; }
  .sunset-region-hero > div { gap: 1.75rem; }
}
@media (max-width: 640px) {
  body { font-size: 15px; }
  .sunset-region-main > div { padding-top: 1rem; }
  .sunset-screen-home, .sunset-screen-landing, .sunset-screen-section-hub { gap: 1.6rem; }
  .sunset-region-hero { padding: 1.9rem 1.35rem; border-radius: 1.6rem; }
  .sunset-region-hero h1 { font-size: 2.15rem; }
  .sunset-region-hero div > p:nth-of-type(2) { font-size: 1.12rem; }
  .sunset-region-hero > div > div > ul { margin-top: 1.4rem; }
  .sunset-region-notice-panel { border-radius: 1.35rem; padding: 1.25rem 1.2rem; }
  .sunset-region-notice-panel li a span:first-child { white-space: normal; }
  .sunset-region-quick-menu ul { grid-template-columns: repeat(2, 1fr); gap: 0.65rem; }
  .sunset-region-quick-menu a { min-height: 7.75rem; border-radius: 1.35rem; padding: 1.15rem 1rem; }
  .sunset-region-stat-band { border-radius: 1.6rem; padding: 1.15rem; }
  .sunset-region-stat-band dl > div { border-radius: 1.2rem; padding: 1.1rem; }
  .sunset-region-stat-band dd { font-size: 1.7rem; }
  .sunset-region-latest { border-radius: 1.6rem; padding: 1.35rem 1.2rem 0.6rem; }
  .sunset-region-latest img { display: none; }
  .sunset-region-section-header h2 { font-size: 1.25rem; }
  .sunset-region-cta-band { border-radius: 1.6rem; padding: 1.9rem 1.35rem; }
  .sunset-region-article { border-radius: 1.6rem; padding: 1.7rem 1.25rem; }
  .sunset-screen-list, .sunset-screen-board, .sunset-screen-search, .sunset-screen-sitemap { border-radius: 1.6rem; padding: 1.35rem; }
  .sunset-block-heading { font-size: 1.18rem; }
  .sunset-block-quick-links { border-radius: 1.6rem; padding: 1.15rem; }
  .sunset-block-stats { border-radius: 1.6rem; padding: 1.25rem; }
  .sunset-block-stats li > span:nth-child(2) { font-size: 1.5rem; }
  .sunset-block-notice-list { padding-inline: 1rem; }
  .sunset-block-notice-list a > span { white-space: normal; }
  .sunset-block-table table { font-size: 0.85rem; }
  .sunset-block-table th, .sunset-block-table td { padding: 0.55rem 0.6rem; }
  .sunset-block-cta { border-radius: 1.6rem; padding: 1.9rem 1.35rem; }
  .sunset-block-tabs [role="tab"] { padding: 0.6rem 0.85rem; }
}
.sunset-region-hero a.bg-foreground { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); }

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
.sunset-region-hero a.bg-foreground { color: hsl(0 0% 100%); }

/* ── 레이아웃 재배열: 같은 HTML, 다른 골격 ───────────────────
   섹션 순서(히어로→빠른 메뉴 겹침→지표→기능→최신→CTA), 전면 히어로,
   하단 소식 스트립, 엇갈린 기능 카드까지 CSS만으로 재배치합니다. */
.sunset-region-main > div { padding-top: 0; }
.sunset-screen-home { gap: 3.5rem; }
.sunset-screen-home .sunset-region-hero { order: 1; }
.sunset-screen-home .sunset-region-quick-menu { order: 2; }
.sunset-screen-home .sunset-region-stat-band { order: 3; }
.sunset-screen-home .sunset-region-features { order: 4; }
.sunset-screen-home .sunset-region-latest { order: 5; }
.sunset-screen-home .sunset-region-cta-band { order: 6; }
.sunset-region-hero { width: 100vw; margin-inline: calc(50% - 50vw); border-radius: 0 0 3rem 3rem; padding: 3.5rem max(3.25rem, calc((100vw - 1200px) / 2)) 6.5rem; }
.sunset-region-hero > div { grid-template-columns: 1fr; gap: 2.5rem; }
.sunset-region-hero > div > div:first-child { max-width: 47rem; }
.sunset-region-hero h1 { font-size: clamp(2.9rem, 5.2vw, 4.4rem); }
.sunset-region-notice-panel { padding: 1.5rem 1.75rem 1.25rem; }
.sunset-region-notice-panel ul { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.9rem; margin-bottom: 0.5rem; }
.sunset-region-notice-panel li { border-bottom: 0; background: hsl(var(--sunset-muted)); border-radius: 1.25rem; }
.sunset-region-notice-panel li a { flex-direction: column; align-items: flex-start; justify-content: flex-start; gap: 0.55rem; height: 100%; min-height: 6.5rem; padding: 1.1rem 1.15rem; margin-inline: 0; }
.sunset-region-notice-panel li a span:first-child { white-space: normal; line-height: 1.45; }
.sunset-region-notice-panel > a:last-child { align-self: flex-end; margin-top: 0.75rem; }
.sunset-screen-home .sunset-region-quick-menu { position: relative; z-index: 2; margin-top: -6.5rem; padding-inline: 2rem; }
.sunset-region-gnb { justify-content: center; }
.sunset-region-gnb > span:last-child { margin-left: auto; }
@media (min-width: 1024px) {
  .sunset-region-features > div { grid-template-columns: 1fr 1fr; gap: 1.4rem; }
  .sunset-region-features article:nth-child(even) { transform: translateY(2.25rem); }
  .sunset-region-features article:nth-child(even):hover { transform: translateY(calc(2.25rem - 4px)); }
  .sunset-region-latest > div:last-child { grid-template-columns: repeat(3, 1fr); gap: 1.1rem; }
  .sunset-region-latest > div:last-child > a { flex-direction: column; align-items: stretch; height: 100%; margin-inline: 0; background: hsl(var(--sunset-muted)); border-bottom: 0; }
  .sunset-region-latest img { width: 100%; height: 8.5rem; object-fit: cover; }
}
.sunset-region-article h1 { text-align: center; }
@media (max-width: 1024px) {
  .sunset-region-notice-panel ul { grid-template-columns: repeat(2, 1fr); }
  .sunset-region-hero { padding-inline: 2.4rem; }
}
@media (max-width: 640px) {
  .sunset-region-hero { border-radius: 0 0 1.8rem 1.8rem; padding: 2.2rem 1.35rem 5rem; }
  .sunset-region-notice-panel ul { grid-template-columns: 1fr; }
  .sunset-region-notice-panel li a { min-height: 0; }
  .sunset-screen-home .sunset-region-quick-menu { margin-top: -4.25rem; padding-inline: 0.5rem; }
}

/* 게시물 타이틀 배너: 밝은 블루 그라데이션의 큰 둥근 배너. */
.sunset-region-article-header, .sunset-block-title-banner { border: 0; border-radius: 2rem; background: linear-gradient(120deg, hsl(214 100% 94%), hsl(38 92% 92%)); padding: 3.5rem; text-align: left; }
.sunset-region-article-header h1, .sunset-block-title-banner h2 { margin-inline: 0; text-align: left; border-bottom: 0; padding-bottom: 0; color: hsl(224 58% 13%); font-size: clamp(2.4rem, 4.5vw, 3.4rem); }
.sunset-region-article-header p, .sunset-block-title-banner p { margin-inline: 0; text-align: left; color: hsl(218 22% 36%); }
.sunset-region-article-header p:first-child, .sunset-block-title-banner p:first-child { color: hsl(217 82% 44%); }
.sunset-block-title-banner a { border-radius: 999px; background: hsl(217 82% 48%); color: hsl(0 0% 100%); }
@media (max-width: 640px) { .sunset-region-article-header, .sunset-block-title-banner { padding: 2rem 1.5rem; border-radius: 1.5rem; } }

/* ── 대형 금융 포털 골격: 따뜻한 옐로 포인트 ─────────────────
   흰 헤더와 텍스트 GNB, 크림색 히어로 밴드, 겹치는 빠른 메뉴 바,
   얇은 테두리의 상품 카드로 대형 금융 포털의 실제 구성을 재현합니다. */
:root {
  --sunset-background: 40 20% 98%; --sunset-paper: 40 20% 98%;
  --sunset-foreground: 220 8% 16%; --sunset-ink: 220 8% 15%; --sunset-ink-2: 36 18% 24%;
  --sunset-primary: 47 100% 50%; --sunset-primary-foreground: 220 8% 14%;
  --sunset-secondary: 47 100% 92%; --sunset-secondary-foreground: 36 60% 22%;
  --sunset-muted: 40 18% 95%; --sunset-muted-foreground: 220 6% 42%;
  --sunset-accent: 47 100% 92%; --sunset-accent-foreground: 36 60% 22%;
  --sunset-border: 40 14% 89%; --sunset-ring: 36 90% 42%;
  --sunset-amber: 47 100% 50%; --sunset-coral: 36 90% 42%;
  --sunset-article-link: 36 80% 30%; --sunset-article-accent: 36 90% 38%; --sunset-article-ink: 220 8% 14%;
  --sunset-radius: 1.25rem; --sunset-content-width: 1180px;
}
body { background: hsl(0 0% 100%); letter-spacing: -0.02em; }
.sunset-region-main { background: hsl(0 0% 100%); }
.sunset-region-header { position: sticky; top: 0; z-index: 50; background: hsl(0 0% 100%); box-shadow: none; border-bottom: 1px solid hsl(var(--sunset-border)); }
.sunset-region-utility { background: hsl(0 0% 100%); border-bottom: 1px solid hsl(40 14% 93%); font-size: 12px; }
.sunset-region-utility a:hover { background: transparent; color: hsl(var(--sunset-ink)); }
.sunset-region-utility button[aria-pressed="true"] { background: hsl(var(--sunset-ink)); color: hsl(var(--sunset-primary)); }
.sunset-region-masthead { padding-block: 1.1rem 0.4rem; }
.sunset-region-masthead form label { height: 2.9rem; border: 0; border-bottom: 2px solid hsl(var(--sunset-ink)); border-radius: 0; background: transparent; }
.sunset-region-masthead form button { background: hsl(var(--sunset-primary)); color: hsl(var(--sunset-ink)); margin: 0 0 0.35rem; padding-inline: 1.2rem; }
.sunset-region-masthead form button:hover { background: hsl(47 100% 44%); color: hsl(var(--sunset-ink)); }
.sunset-region-gnb { justify-content: flex-start; gap: 2.4rem; padding-block: 0; font-size: 1.06rem; }
.sunset-region-gnb > span > a { height: 3.6rem; padding-inline: 0.1rem; border-radius: 0; color: hsl(var(--sunset-ink)); font-weight: 650; box-shadow: inset 0 -4px 0 transparent; }
.sunset-region-gnb > span > a:hover { background: transparent; color: hsl(var(--sunset-ink)); box-shadow: inset 0 -4px 0 hsl(47 100% 72%); }
.sunset-region-gnb > span > a[aria-current] { background: transparent; color: hsl(var(--sunset-ink)); font-weight: 800; box-shadow: inset 0 -5px 0 hsl(var(--sunset-primary)); }
.sunset-region-gnb > span > a span { color: hsl(36 90% 42%); }
.sunset-region-gnb > span:last-child { margin-left: auto; }
.sunset-region-gnb > span:last-child > a { background: transparent; color: hsl(var(--sunset-muted-foreground)); font-size: 0.92rem; }
.sunset-region-megamenu { border-radius: 0 0 1.25rem 1.25rem; box-shadow: 0 32px 48px -36px hsl(36 30% 20% / 0.4); }
.sunset-region-megamenu > div > ul > li { background: hsl(40 24% 96%); border-radius: 1rem; }
.sunset-region-megamenu li li a:hover { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-ink)); }
.sunset-screen-home { gap: 3.25rem; }
.sunset-region-hero { width: auto; margin-inline: 0; border-radius: 1.75rem; background: linear-gradient(100deg, hsl(47 100% 93%) 0%, hsl(40 60% 97%) 58%, hsl(0 0% 100%) 100%); box-shadow: none; padding: 3.2rem 3.4rem 6.2rem; }
.sunset-region-hero > div { grid-template-columns: 1.12fr 0.88fr; gap: 3.5rem; align-items: center; }
.sunset-region-hero p:first-child { color: hsl(36 85% 34%); letter-spacing: 0.08em; }
.sunset-region-hero h1 { font-size: clamp(2.3rem, 3.6vw, 3.1rem); line-height: 1.16; }
.sunset-region-hero div > p:nth-of-type(2) { font-size: 1.28rem; }
.sunset-region-hero a { background: hsl(var(--sunset-primary)); color: hsl(var(--sunset-ink)); box-shadow: none; min-height: 3.1rem; }
.sunset-region-hero a:hover { background: hsl(47 100% 44%); color: hsl(var(--sunset-ink)); }
.sunset-region-hero a.bg-foreground { background: hsl(var(--sunset-primary)); color: hsl(var(--sunset-ink)); }
.sunset-region-hero > div > div > ul li::before { color: hsl(36 90% 38%); }
.sunset-region-notice-panel { border: 1px solid hsl(40 20% 90%); border-radius: 1.25rem; box-shadow: 0 24px 40px -34px hsl(36 30% 20% / 0.45); padding: 1.5rem 1.6rem; }
.sunset-region-notice-panel ul { display: block; margin-bottom: 0.4rem; }
.sunset-region-notice-panel li { background: transparent; border-radius: 0; border-bottom: 1px solid hsl(40 16% 92%); }
.sunset-region-notice-panel li:last-child { border-bottom: 0; }
.sunset-region-notice-panel li a { flex-direction: row; align-items: center; min-height: 2.9rem; padding: 0.6rem 0.4rem; margin-inline: -0.4rem; border-radius: 0.6rem; }
.sunset-region-notice-panel li a:hover { background: hsl(47 100% 95%); color: hsl(var(--sunset-ink)); }
.sunset-region-notice-panel li a span:last-child { background: transparent; padding: 0; margin-top: 0; }
.sunset-region-notice-panel > div:first-of-type a, .sunset-region-notice-panel > a:last-child { background: hsl(var(--sunset-secondary)); color: hsl(36 70% 26%); }
.sunset-region-notice-panel > a:last-child:hover { background: hsl(var(--sunset-primary)); color: hsl(var(--sunset-ink)); }
.sunset-screen-home .sunset-region-quick-menu { margin-top: -4.6rem; padding-inline: 2.5rem; }
.sunset-region-quick-menu ul { gap: 0; background: hsl(0 0% 100%); border: 1px solid hsl(40 16% 90%); border-radius: 1.25rem; box-shadow: 0 28px 44px -36px hsl(36 30% 20% / 0.45); padding: 1.4rem 1rem; }
.sunset-region-quick-menu li + li { border-left: 1px solid hsl(40 16% 92%); }
.sunset-region-quick-menu a { align-items: center; text-align: center; min-height: 0; padding: 0.4rem 0.8rem; border-radius: 1rem; box-shadow: none; }
.sunset-region-quick-menu a:hover { transform: none; box-shadow: none; background: hsl(47 100% 96%); }
.sunset-region-quick-menu a::before { width: 3.6rem; height: 3.6rem; background: hsl(47 100% 90%); color: hsl(36 75% 30%); }
.sunset-region-quick-menu a:hover::before { background: hsl(var(--sunset-primary)); color: hsl(var(--sunset-ink)); }
.sunset-region-quick-menu a span:last-child { text-align: center; font-size: 0.84rem; }
.sunset-region-section-header h2 { font-size: 1.45rem; }
.sunset-region-section-header h2::before { content: ""; display: inline-block; width: 0.4rem; height: 1.15rem; margin-right: 0.6rem; border-radius: 999px; background: hsl(var(--sunset-primary)); vertical-align: -0.14rem; }
.sunset-region-stat-band, .sunset-region-latest { border: 1px solid hsl(40 16% 90%); border-radius: 1.25rem; box-shadow: none; }
.sunset-region-stat-band dl > div { background: hsl(40 30% 97%); border-radius: 1rem; }
.sunset-region-stat-band dd { color: hsl(var(--sunset-ink)); }
.sunset-region-stat-band dd::after { content: ""; display: block; width: 2rem; height: 4px; margin-top: 0.5rem; border-radius: 999px; background: hsl(var(--sunset-primary)); }
.sunset-region-features article, .sunset-region-features > div > article { border: 1px solid hsl(40 16% 90%); border-radius: 1.25rem; box-shadow: none; }
.sunset-region-features article::before { background: hsl(47 100% 90%); color: hsl(36 75% 30%); }
.sunset-region-features article > a { background: hsl(47 100% 92%); color: hsl(36 70% 26%); }
@media (min-width: 1024px) {
  .sunset-region-features > div { grid-template-columns: repeat(4, 1fr); }
  .sunset-region-features article:nth-child(even), .sunset-region-features article:nth-child(even):hover { transform: none; }
  .sunset-region-latest > div:last-child > a { background: hsl(40 30% 97%); border-radius: 1rem; }
}
.sunset-region-latest > div:last-child > a:hover { background: hsl(47 100% 95%); }
.sunset-region-latest > div:last-child > a:hover > span:first-child > span:nth-child(2) { color: hsl(var(--sunset-ink)); }
.sunset-region-cta-band { background: hsl(220 8% 16%); border-radius: 1.25rem; box-shadow: none; }
.sunset-region-cta-band h2 { color: hsl(0 0% 100%); }
.sunset-region-cta-band p { color: hsl(40 14% 78%); }
.sunset-region-cta-band a { background: hsl(var(--sunset-primary)); color: hsl(var(--sunset-ink)); }
.sunset-region-article, .sunset-screen-list, .sunset-screen-board, .sunset-screen-search, .sunset-screen-sitemap { border: 1px solid hsl(40 16% 90%); border-radius: 1.25rem; box-shadow: none; }
.sunset-region-article-header, .sunset-block-title-banner { background: linear-gradient(110deg, hsl(47 100% 92%), hsl(40 50% 97%)); border-radius: 1.25rem; }
.sunset-block-title-banner a { background: hsl(var(--sunset-primary)); color: hsl(var(--sunset-ink)); }
.sunset-block-card, .sunset-block-quick-links, .sunset-block-stats, .sunset-block-notice-list, .sunset-block-accordion { background: hsl(40 30% 97%); border-radius: 1.25rem; }
.sunset-block-tabs [role="tab"][aria-selected="true"] { background: hsl(var(--sunset-ink)); color: hsl(var(--sunset-primary)); box-shadow: none; }
.sunset-block-cta, .sunset-block-banner { background: linear-gradient(110deg, hsl(47 100% 92%), hsl(40 50% 97%)); border-radius: 1.25rem; }
.sunset-block-cta a, .sunset-block-banner a { background: hsl(var(--sunset-primary)); color: hsl(var(--sunset-ink)); }
.sunset-region-latest > div:last-child { counter-reset: sunset-rank; }
.sunset-region-latest > div:last-child > a { counter-increment: sunset-rank; }
.sunset-region-latest > div:last-child > a::before { content: counter(sunset-rank); flex-shrink: 0; color: hsl(36 90% 40%); font-size: 1.35rem; font-weight: 800; font-variant-numeric: tabular-nums; }
.sunset-region-footer { background: hsl(40 16% 96%); border-radius: 0; }
@media (max-width: 1024px) { .sunset-region-hero > div { grid-template-columns: 1fr; } }
@media (max-width: 640px) {
  .sunset-region-hero { padding: 2.2rem 1.25rem 5.6rem; }
  .sunset-screen-home .sunset-region-quick-menu { margin-top: -4.4rem; }
  .sunset-region-quick-menu ul { grid-template-columns: repeat(5, 1fr); padding: 1rem 0.25rem; }
  .sunset-region-quick-menu a { padding: 0.3rem 0.1rem; }
  .sunset-region-quick-menu a::before { width: 2.7rem; height: 2.7rem; }
  .sunset-region-quick-menu a span:last-child { display: none; }
  .sunset-region-gnb { gap: 1.3rem; }
}
$css$),
        ('디지털 뱅킹형', '흰 헤더와 텍스트 GNB, 블루 히어로 카드와 아이콘 빠른 메뉴, 상품 카드까지 앱형 디지털 뱅킹 골격을 CSS만으로 재현한 디자인입니다.', $css$/* SUNSET CMS 샘플 테마 — 디지털 뱅킹형
   모바일 앱처럼 부드러운 디지털 뱅킹 골격을 CSS만으로 재현합니다.
   밝은 배경과 넉넉한 여백, 알약형 메뉴와 버튼, 큰 둥근 히어로 카드와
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
body { background: hsl(var(--sunset-background)); color: hsl(var(--sunset-foreground)); font-size: 16px; line-height: 1.6; letter-spacing: -0.012em; }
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
.sunset-region-main > div { padding-top: 2.25rem; padding-bottom: 5rem; }
.sunset-screen-home, .sunset-screen-landing, .sunset-screen-section-hub { display: flex; flex-direction: column; gap: 3rem; }
.sunset-screen-home > *, .sunset-screen-landing > *, .sunset-screen-section-hub > * { margin-top: 0 !important; }
.sunset-region-banner { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-ink)); border-radius: 1.5rem; box-shadow: 0 18px 36px -28px hsl(var(--sunset-shadow) / 0.5); padding: 1rem 1.5rem; font-weight: 700; }
/* ── 히어로 ───────────────────────────────────────────────── */
.sunset-region-hero { position: relative; overflow: hidden; background: radial-gradient(34rem 22rem at 92% -25%, hsl(174 70% 82% / 0.85), transparent 62%), radial-gradient(24rem 18rem at -6% 118%, hsl(214 90% 86% / 0.9), transparent 60%), linear-gradient(122deg, hsl(174 58% 92%) 0%, hsl(0 0% 100%) 55%, hsl(214 84% 93%) 115%); color: hsl(var(--sunset-ink)); border-radius: 2.25rem; padding: 3rem 3.1rem; box-shadow: 0 36px 68px -44px hsl(var(--sunset-shadow) / 0.5); }
.sunset-region-hero > div { gap: 3.25rem; }
.sunset-region-hero p:first-child { color: hsl(var(--sunset-coral)); font-size: 0.8rem; font-weight: 800; letter-spacing: 0.17em; }
.sunset-region-hero h1 { margin-top: 0.75rem; color: hsl(var(--sunset-ink)); font-size: clamp(2.5rem, 4.4vw, 3.55rem); font-weight: 800; line-height: 1.08; letter-spacing: -0.04em; }
.sunset-region-hero h2, .sunset-region-hero h3 { color: hsl(var(--sunset-ink)); }
.sunset-region-hero div > p:nth-of-type(2) { margin-top: 1.2rem; max-width: 35rem; color: hsl(var(--sunset-ink)); font-size: 1.42rem; font-weight: 720; line-height: 1.48; letter-spacing: -0.025em; }
.sunset-region-hero div > p:nth-of-type(3) { margin-top: 0.85rem; max-width: 33rem; color: hsl(var(--sunset-muted-foreground)); font-size: 1.02rem; line-height: 1.72; }
.sunset-region-hero p, .sunset-region-hero li { color: hsl(var(--sunset-muted-foreground)); }
.sunset-region-hero div > div { margin-top: 2rem; gap: 0.8rem; }
.sunset-region-hero a { display: inline-flex; align-items: center; justify-content: center; min-height: 3.4rem; background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); border-radius: 999px; padding: 0.85rem 1.9rem; font-weight: 780; text-decoration: none; box-shadow: 0 18px 32px -18px hsl(var(--sunset-primary) / 0.75); }
.sunset-region-hero a.bg-foreground { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); }
.sunset-region-hero div > div > a + a { background: hsl(var(--sunset-card)); color: hsl(var(--sunset-ink)); border: 1px solid hsl(var(--sunset-border)); box-shadow: none; text-decoration: none; }
.sunset-region-hero div > div > a + a:hover { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); }
.sunset-region-hero > div > div > ul { margin-top: 2rem; border-top: 1px solid hsl(var(--sunset-border)); padding-top: 1.15rem; gap: 0.55rem 1.9rem; font-size: 0.9rem; }
.sunset-region-hero > div > div > ul li::before { content: "✓ "; color: hsl(var(--sunset-coral)); font-weight: 800; }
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
.sunset-region-notice-panel li a span:last-child { flex-shrink: 0; width: fit-content; margin-top: 0.35rem; background: hsl(var(--sunset-muted)); color: hsl(var(--sunset-muted-foreground)); border-radius: 999px; padding: 0.18rem 0.65rem; font-size: 0.76rem; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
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
.sunset-region-quick-menu a:hover { background: hsl(var(--sunset-secondary)); transform: translateY(-4px); }
.sunset-region-quick-menu a span:first-child { color: hsl(var(--sunset-ink)); font-size: 1.05rem; font-weight: 800; }
.sunset-region-quick-menu a span:last-child { max-width: none; color: hsl(var(--sunset-muted-foreground)); font-size: 0.82rem; line-height: 1.5; text-align: center; }
.sunset-region-quick-menu a:hover span:first-child { color: hsl(var(--sunset-primary)); }
.sunset-region-quick-menu a:hover span:last-child { color: hsl(var(--sunset-muted-foreground)); }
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
.sunset-region-cta-band { background: linear-gradient(122deg, hsl(174 58% 91%), hsl(214 84% 93%)); color: hsl(var(--sunset-ink)); border-radius: 2rem; padding: 2.75rem 3rem; box-shadow: 0 30px 54px -42px hsl(var(--sunset-shadow) / 0.5); }
.sunset-region-cta-band p { color: hsl(var(--sunset-muted-foreground)); }
.sunset-region-cta-band h2 { color: hsl(var(--sunset-ink)); font-size: 1.85rem; font-weight: 780; letter-spacing: -0.03em; }
.sunset-region-cta-band a { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); border-radius: 999px; padding: 0.85rem 1.8rem; font-weight: 780; }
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
.sunset-block-quick-links a:hover { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); transform: translateY(-4px); }
.sunset-block-quick-links a > span:first-of-type, .sunset-block-quick-links li > div > span:first-of-type { font-size: 1rem; font-weight: 800; }
.sunset-block-quick-links a > span:first-of-type span:last-child { display: none; }
.sunset-block-quick-links a > span:last-of-type, .sunset-block-quick-links li > div > span:last-of-type { margin-top: 0; color: hsl(var(--sunset-muted-foreground)); font-size: 0.83rem; line-height: 1.5; }
.sunset-block-quick-links a:hover > span:last-of-type { color: hsl(var(--sunset-muted-foreground)); }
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
.sunset-block-cta { background: linear-gradient(122deg, hsl(174 58% 91%), hsl(214 84% 93%)); color: hsl(var(--sunset-ink)); border-radius: 2rem; padding: 2.7rem 2.9rem; box-shadow: 0 30px 54px -42px hsl(var(--sunset-shadow) / 0.5); }
.sunset-block-cta h3 { color: hsl(var(--sunset-ink)); font-size: 1.6rem; font-weight: 780; letter-spacing: -0.028em; }
.sunset-block-cta p { color: hsl(var(--sunset-muted-foreground)); line-height: 1.72; }
.sunset-block-cta a, .sunset-block-cta button { display: inline-flex; align-items: center; background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); border: 0; border-radius: 999px; padding: 0.9rem 1.9rem; font-weight: 780; text-decoration: none; cursor: pointer; box-shadow: 0 18px 32px -18px hsl(var(--sunset-primary) / 0.75); }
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
.sunset-block-banner { background: linear-gradient(122deg, hsl(174 58% 91%), hsl(214 84% 93%)); color: hsl(var(--sunset-ink)); border-radius: 2rem; padding: 2.3rem; }
.sunset-block-banner a { display: inline-flex; background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); border-radius: 999px; padding: 0.65rem 1.35rem; font-weight: 780; text-decoration: none; }
.sunset-block-layout-row { gap: 1.5rem; }
.sunset-block-layout-row > * { min-width: 0; }
.sunset-screen-home .sunset-block-card { height: 100%; }
.sunset-region-popup { background: hsl(var(--sunset-popover)); color: hsl(var(--sunset-popover-foreground)); border: 0; border-radius: 1.75rem; box-shadow: 0 40px 72px -34px hsl(var(--sunset-shadow) / 0.55); padding: 2rem; }
.sunset-region-popup h2 { color: hsl(var(--sunset-ink)); }
.sunset-screen-not-found a, .sunset-screen-error a { background: linear-gradient(90deg, hsl(174 72% 30%), hsl(var(--sunset-primary))); color: hsl(0 0% 100%); border-radius: 999px; padding: 0.8rem 1.7rem; font-weight: 800; }
/* ── 푸터 ─────────────────────────────────────────────────── */
.sunset-region-footer { background: hsl(var(--sunset-muted)); color: hsl(var(--sunset-muted-foreground)); border-radius: 2.25rem 2.25rem 0 0; margin-top: 3rem; }
.sunset-region-footer :is(a, p, span, li) { color: hsl(var(--sunset-muted-foreground)); }
.sunset-region-footer a:hover { color: hsl(var(--sunset-primary)); }
.sunset-region-footer > div > div:first-child { padding-block: 2.25rem 1.5rem; }
.sunset-region-footer > div > div:last-child { border-top-color: hsl(var(--sunset-border)); padding-block: 1.15rem; font-size: 0.8rem; }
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
  .sunset-region-hero { border-radius: 1.6rem; padding: 1.9rem 1.35rem; }
  .sunset-region-hero h1 { font-size: 2.15rem; }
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
.sunset-region-hero a.bg-foreground { color: hsl(0 0% 100%); }
.sunset-region-header input { background: transparent; border: 0; box-shadow: none; }
.sunset-block-stats li > span:nth-of-type(2), .sunset-block-stats :is(strong, b, dd) { font-size: 1.75rem; letter-spacing: -0.04em; }

/* ── 레이아웃 재배열: 앱형 골격 ──────────────────────────────
   빠른 메뉴를 맨 위 아이콘 행으로 올리고, 히어로는 가운데 정렬 카드,
   최신 콘텐츠는 가로 스크롤 카드, 기능은 한 줄 목록으로 바꿉니다. */
.sunset-region-header { position: sticky; top: 0.75rem; z-index: 50; width: min(1140px, calc(100% - 2rem)); margin: 0.75rem auto 0; border-radius: 2rem; overflow: visible; }
.sunset-region-utility { border-radius: 2rem 2rem 0 0; }
.sunset-region-main > div { max-width: 1140px; margin-inline: auto; padding-top: 1.75rem; }
.sunset-screen-home { gap: 2.25rem; }
.sunset-screen-home .sunset-region-quick-menu { order: 1; }
.sunset-screen-home .sunset-region-hero { order: 2; }
.sunset-screen-home .sunset-region-stat-band { order: 3; }
.sunset-screen-home .sunset-region-latest { order: 4; }
.sunset-screen-home .sunset-region-features { order: 5; }
.sunset-screen-home .sunset-region-cta-band { order: 6; }
.sunset-region-quick-menu ul { grid-template-columns: repeat(5, 1fr); gap: 0.9rem; }
.sunset-region-quick-menu a { align-items: center; text-align: center; min-height: 0; padding: 1.35rem 0.8rem 1.15rem; }
.sunset-region-quick-menu a::before { width: 3.9rem; height: 3.9rem; font-size: 1rem; }
.sunset-region-quick-menu a span:last-child { text-align: center; font-size: 0.82rem; }
.sunset-region-hero > div { grid-template-columns: 1fr; gap: 2.25rem; text-align: center; }
.sunset-region-hero > div > div:first-child { max-width: 44rem; margin-inline: auto; }
.sunset-region-hero div > p:nth-of-type(2), .sunset-region-hero div > p:nth-of-type(3) { margin-inline: auto; }
.sunset-region-hero div > div { justify-content: center; }
.sunset-region-hero > div > div > ul { justify-content: center; }
.sunset-region-notice-panel { text-align: left; max-width: 52rem; width: 100%; margin-inline: auto; }
.sunset-region-notice-panel ul { display: grid; grid-template-columns: 1fr 1fr; column-gap: 2rem; }
@media (min-width: 1024px) {
  .sunset-region-latest > div:last-child { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; gap: 1.1rem; padding-bottom: 1rem; }
  .sunset-region-latest > div:last-child > a { flex: 0 0 21rem; scroll-snap-align: start; flex-direction: column; align-items: stretch; margin-inline: 0; background: hsl(var(--sunset-muted)); border-bottom: 0; border-radius: 1.5rem; }
  .sunset-region-latest img { width: 100%; height: 8.5rem; object-fit: cover; }
  .sunset-region-features > div { grid-template-columns: 1fr; gap: 1rem; }
  .sunset-region-features article { display: grid; grid-template-columns: 4.5rem 1fr auto; column-gap: 1.4rem; align-items: center; }
  .sunset-region-features article::before { grid-row: 1 / span 2; }
  .sunset-region-features h3 { margin-top: 0; }
  .sunset-region-features article > a { grid-column: 3; grid-row: 1 / span 2; margin-top: 0; }
}
@media (max-width: 640px) {
  .sunset-region-header { top: 0.5rem; width: calc(100% - 1rem); border-radius: 1.5rem; }
  .sunset-region-quick-menu ul { grid-template-columns: repeat(5, 1fr); gap: 0.45rem; }
  .sunset-region-quick-menu a { padding: 0.9rem 0.25rem 0.8rem; border-radius: 1.25rem; }
  .sunset-region-quick-menu a::before { width: 2.9rem; height: 2.9rem; }
  .sunset-region-quick-menu a span:first-child { font-size: 0.92rem; }
  .sunset-region-quick-menu a span:last-child { display: none; }
  .sunset-region-notice-panel ul { grid-template-columns: 1fr; }
}

/* 게시물 타이틀 배너: 민트 그라데이션 배너에 가운데 정렬 제목. */
.sunset-region-article-header, .sunset-block-title-banner { border: 0; border-radius: 2.5rem; background: linear-gradient(135deg, hsl(174 62% 92%), hsl(205 86% 92%)); padding: 3.5rem; text-align: center; }
.sunset-region-article-header h1, .sunset-block-title-banner h2 { margin-inline: auto; border-bottom: 0; padding-bottom: 0; color: hsl(222 42% 14%); font-size: clamp(2.3rem, 4.5vw, 3.3rem); }
.sunset-region-article-header p, .sunset-block-title-banner p { margin-inline: auto; color: hsl(210 20% 34%); }
.sunset-region-article-header p:first-child, .sunset-block-title-banner p:first-child { color: hsl(174 72% 28%); }
.sunset-block-title-banner a { border-radius: 999px; background: hsl(205 86% 38%); color: hsl(0 0% 100%); }
@media (max-width: 640px) { .sunset-region-article-header, .sunset-block-title-banner { padding: 2rem 1.5rem; border-radius: 1.75rem; } }

/* ── 디지털 뱅킹 골격: 블루 히어로 카드 ─────────────────────
   흰 헤더와 텍스트 GNB, 블루 그라데이션 히어로 카드, 아이콘 빠른
   메뉴 카드, 얇은 테두리의 상품 카드로 앱형 금융 구성을 재현합니다. */
:root {
  --sunset-background: 218 40% 97%; --sunset-paper: 218 40% 97%;
  --sunset-foreground: 222 30% 15%; --sunset-ink: 222 32% 14%; --sunset-ink-2: 222 60% 24%;
  --sunset-primary: 222 100% 50%; --sunset-primary-foreground: 0 0% 100%;
  --sunset-secondary: 220 100% 94%; --sunset-secondary-foreground: 222 80% 32%;
  --sunset-muted: 218 36% 95%; --sunset-muted-foreground: 220 12% 42%;
  --sunset-accent: 220 100% 94%; --sunset-accent-foreground: 222 80% 32%;
  --sunset-border: 218 30% 90%; --sunset-ring: 222 100% 50%;
  --sunset-amber: 222 100% 50%; --sunset-coral: 199 95% 42%;
  --sunset-article-link: 222 90% 42%; --sunset-article-accent: 222 100% 50%; --sunset-article-ink: 222 32% 14%;
  --sunset-radius: 1.25rem; --sunset-content-width: 1180px;
}
body { background: hsl(218 40% 97%); letter-spacing: -0.02em; }
.sunset-region-header { position: static; width: auto; margin: 0; border-radius: 0; background: hsl(0 0% 100%); border-bottom: 1px solid hsl(var(--sunset-border)); box-shadow: none; }
.sunset-region-utility { background: hsl(0 0% 100%); border-radius: 0; border-bottom: 1px solid hsl(218 30% 94%); }
.sunset-region-utility button[aria-pressed="true"] { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); }
.sunset-region-masthead { padding-block: 1.1rem 0.4rem; }
.sunset-region-masthead form label { background: hsl(218 36% 95%); }
.sunset-region-masthead form button { background: hsl(var(--sunset-primary)); }
.sunset-region-gnb { justify-content: flex-start; gap: 2.4rem; padding-block: 0; font-size: 1.06rem; }
.sunset-region-gnb > span > a { height: 3.6rem; padding-inline: 0.1rem; border-radius: 0; color: hsl(var(--sunset-ink)); font-weight: 650; box-shadow: inset 0 -4px 0 transparent; }
.sunset-region-gnb > span > a:hover { background: transparent; color: hsl(var(--sunset-primary)); box-shadow: inset 0 -4px 0 hsl(220 100% 82%); }
.sunset-region-gnb > span > a[aria-current] { background: transparent; color: hsl(var(--sunset-primary)); font-weight: 800; box-shadow: inset 0 -4px 0 hsl(var(--sunset-primary)); }
.sunset-region-gnb > span:last-child { margin-left: auto; }
.sunset-region-gnb > span:last-child > a { background: transparent; color: hsl(var(--sunset-muted-foreground)); font-size: 0.92rem; }
.sunset-region-megamenu { border-radius: 0 0 1.25rem 1.25rem; }
.sunset-region-main > div { max-width: 1180px; padding-top: 1.75rem; }
.sunset-screen-home { gap: 2.75rem; }
.sunset-screen-home .sunset-region-hero { order: 1; }
.sunset-screen-home .sunset-region-quick-menu { order: 2; }
.sunset-screen-home .sunset-region-stat-band { order: 3; }
.sunset-screen-home .sunset-region-latest { order: 4; }
.sunset-screen-home .sunset-region-features { order: 5; }
.sunset-screen-home .sunset-region-cta-band { order: 6; }
.sunset-region-hero { background: linear-gradient(115deg, hsl(222 100% 46%) 0%, hsl(222 100% 56%) 55%, hsl(199 95% 48%) 115%); color: hsl(0 0% 100%); border-radius: 1.75rem; padding: 3.2rem 3.4rem; box-shadow: 0 32px 52px -40px hsl(222 90% 34% / 0.65); }
.sunset-region-hero > div { grid-template-columns: 1.12fr 0.88fr; gap: 3.25rem; align-items: center; text-align: left; }
.sunset-region-hero > div > div:first-child { max-width: none; margin-inline: 0; }
.sunset-region-hero p:first-child { color: hsl(220 100% 86%); letter-spacing: 0.08em; }
.sunset-region-hero h1 { color: hsl(0 0% 100%); font-size: clamp(2.3rem, 3.6vw, 3.1rem); line-height: 1.16; }
.sunset-region-hero div > p:nth-of-type(2) { color: hsl(0 0% 100%); font-size: 1.28rem; margin-inline: 0; }
.sunset-region-hero div > p:nth-of-type(3) { color: hsl(220 100% 90%); margin-inline: 0; }
.sunset-region-hero p, .sunset-region-hero li { color: hsl(220 100% 90%); }
.sunset-region-hero div > div { justify-content: flex-start; }
.sunset-region-hero a { background: hsl(0 0% 100%); color: hsl(var(--sunset-primary)); box-shadow: none; min-height: 3.1rem; }
.sunset-region-hero a:hover { background: hsl(220 100% 94%); color: hsl(var(--sunset-primary)); }
.sunset-region-hero a.bg-foreground { background: hsl(0 0% 100%); color: hsl(var(--sunset-primary)); }
.sunset-region-hero div > div > a + a { background: transparent; color: hsl(0 0% 100%); border: 1px solid hsl(0 0% 100% / 0.65); }
.sunset-region-hero div > div > a + a:hover { background: hsl(0 0% 100% / 0.14); color: hsl(0 0% 100%); }
.sunset-region-hero > div > div > ul { justify-content: flex-start; border-top-color: hsl(0 0% 100% / 0.28); }
.sunset-region-hero > div > div > ul li::before { color: hsl(220 100% 86%); }
.sunset-region-notice-panel { background: hsl(0 0% 100%); border-radius: 1.25rem; box-shadow: 0 24px 40px -32px hsl(222 80% 20% / 0.55); padding: 1.5rem 1.6rem; max-width: none; }
.sunset-region-notice-panel ul { display: block; }
.sunset-region-notice-panel li a:hover { background: hsl(220 100% 96%); color: hsl(var(--sunset-primary)); }
.sunset-region-notice-panel > div:first-of-type a, .sunset-region-notice-panel > a:last-child { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); }
.sunset-region-notice-panel > a:last-child:hover { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); }
.sunset-region-quick-menu ul { gap: 0; background: hsl(0 0% 100%); border: 1px solid hsl(218 30% 90%); border-radius: 1.25rem; box-shadow: 0 24px 40px -36px hsl(222 50% 24% / 0.4); padding: 1.4rem 1rem; }
.sunset-region-quick-menu li + li { border-left: 1px solid hsl(218 30% 93%); }
.sunset-region-quick-menu a { border-radius: 1rem; box-shadow: none; padding: 0.4rem 0.8rem; }
.sunset-region-quick-menu a:hover { background: hsl(220 100% 97%); }
.sunset-region-quick-menu a::before { width: 3.6rem; height: 3.6rem; background: hsl(220 100% 93%); color: hsl(var(--sunset-primary)); }
.sunset-region-quick-menu a:hover::before { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); }
.sunset-region-section-header h2 { font-size: 1.45rem; }
.sunset-region-stat-band, .sunset-region-latest { background: hsl(0 0% 100%); border: 1px solid hsl(218 30% 90%); border-radius: 1.25rem; box-shadow: none; }
.sunset-region-stat-band dl > div { background: hsl(218 40% 97%); border-radius: 1rem; }
.sunset-region-stat-band dd { color: hsl(var(--sunset-primary)); }
.sunset-region-features article, .sunset-region-features > div > article { background: hsl(0 0% 100%); border: 1px solid hsl(218 30% 90%); border-radius: 1.25rem; box-shadow: none; }
.sunset-region-features article::before { background: hsl(220 100% 93%); color: hsl(var(--sunset-primary)); }
.sunset-region-features article > a { background: hsl(var(--sunset-secondary)); color: hsl(var(--sunset-primary)); }
@media (min-width: 1024px) {
  .sunset-region-features > div { grid-template-columns: repeat(4, 1fr); gap: 1.1rem; }
  .sunset-region-features article { display: flex; }
  .sunset-region-features article::before { grid-row: auto; }
  .sunset-region-features h3 { margin-top: 1rem; }
  .sunset-region-features article > a { grid-column: auto; grid-row: auto; margin-top: auto; }
  .sunset-region-latest > div:last-child { display: grid; grid-template-columns: repeat(3, 1fr); overflow: visible; }
  .sunset-region-latest > div:last-child > a { flex: none; background: hsl(218 40% 97%); border-radius: 1rem; }
}
.sunset-region-cta-band { background: linear-gradient(115deg, hsl(222 100% 46%), hsl(199 95% 48%)); border-radius: 1.25rem; box-shadow: none; }
.sunset-region-cta-band h2 { color: hsl(0 0% 100%); }
.sunset-region-cta-band p { color: hsl(220 100% 90%); }
.sunset-region-cta-band a { background: hsl(0 0% 100%); color: hsl(var(--sunset-primary)); }
.sunset-region-article, .sunset-screen-list, .sunset-screen-board, .sunset-screen-search, .sunset-screen-sitemap { background: hsl(0 0% 100%); border: 1px solid hsl(218 30% 90%); border-radius: 1.25rem; box-shadow: none; }
.sunset-region-article-header, .sunset-block-title-banner { background: linear-gradient(115deg, hsl(222 100% 46%), hsl(199 95% 48%)); border-radius: 1.25rem; text-align: left; }
.sunset-region-article-header h1, .sunset-block-title-banner h2 { color: hsl(0 0% 100%); text-align: left; margin-inline: 0; }
.sunset-region-article-header p, .sunset-block-title-banner p { color: hsl(220 100% 90%); text-align: left; margin-inline: 0; }
.sunset-region-article-header p:first-child, .sunset-block-title-banner p:first-child { color: hsl(220 100% 86%); }
.sunset-block-title-banner a { background: hsl(0 0% 100%); color: hsl(var(--sunset-primary)); }
.sunset-block-card, .sunset-block-quick-links, .sunset-block-stats, .sunset-block-notice-list, .sunset-block-accordion { background: hsl(218 40% 97%); border-radius: 1.25rem; }
.sunset-block-tabs [role="tab"][aria-selected="true"] { background: hsl(var(--sunset-primary)); color: hsl(0 0% 100%); box-shadow: none; }
.sunset-block-cta, .sunset-block-banner { background: linear-gradient(115deg, hsl(222 100% 46%), hsl(199 95% 48%)); border-radius: 1.25rem; }
.sunset-block-cta h3, .sunset-block-banner h3 { color: hsl(0 0% 100%); }
.sunset-block-cta p, .sunset-block-banner p { color: hsl(220 100% 90%); }
.sunset-block-cta a, .sunset-block-banner a { background: hsl(0 0% 100%); color: hsl(var(--sunset-primary)); }
.sunset-region-footer { background: hsl(218 30% 94%); border-radius: 0; }
@media (max-width: 1024px) { .sunset-region-hero > div { grid-template-columns: 1fr; } }
@media (max-width: 640px) {
  .sunset-region-hero { padding: 2.2rem 1.35rem; border-radius: 1.4rem; }
  .sunset-region-quick-menu ul { grid-template-columns: repeat(5, 1fr); padding: 1rem 0.25rem; }
  .sunset-region-quick-menu a { padding: 0.3rem 0.1rem; }
  .sunset-region-quick-menu a::before { width: 2.7rem; height: 2.7rem; }
  .sunset-region-quick-menu a span:last-child { display: none; }
  .sunset-region-gnb { gap: 1.3rem; }
}
$css$)
),
updated AS (
    UPDATE cms_css_theme t
    SET description = s.description,
        css_body = s.css_body,
        version = t.version + 1,
        content_hash = encode(sha256(convert_to(s.css_body, 'UTF8')), 'hex'),
        updated_at = NOW()
    FROM sample s
    WHERE t.name = s.name
      AND t.source = 'SAMPLE'
      AND t.created_by IS NULL
      AND t.version <= 6
    RETURNING t.id, t.version, t.css_body, t.content_hash
)
INSERT INTO cms_css_theme_version (theme_id, version, css_body, content_hash, note)
SELECT id, version, css_body, content_hash, '금융형 샘플 포털 골격 교체'
FROM updated
ON CONFLICT (theme_id, version) DO NOTHING;
