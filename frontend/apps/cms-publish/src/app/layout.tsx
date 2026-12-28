import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';

import { getRootNodeLabel, getTopLevelModuleMenus } from '@/features/content/services/content';
import BannerSlot from '@/features/site/components/BannerSlot';
import PopupModal from '@/features/site/components/PopupModal';
import { BANNER_PLACEMENTS } from '@/features/site/types/Site';

import '../styles/globals.css';
import { withPublicPathSuffix } from '@sunset/cms-pages';

export const metadata: Metadata = {
  title: { default: 'SUNSET CMS', template: '%s | SUNSET CMS' },
  description:
    '작성부터 결재, 발행, 검색·AI 노출까지 콘텐츠 운영의 전 과정을 하나의 흐름으로 관리하는 SUNSET CMS 공개 사이트입니다.',
  icons: { icon: '/icon.svg' },
};

type RootLayoutProps = Readonly<{ children: React.ReactNode }>;

function toMenuHref(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) return withPublicPathSuffix('/');
  return withPublicPathSuffix(trimmed.startsWith('/') ? trimmed : `/${trimmed}`);
}

/** 브랜드 심볼: 지평선 위로 떠오르는 해(선셋). 파비콘(icon.svg)과 같은 도형이다. */
function BrandMark({ className = 'h-9 w-9' }: Readonly<{ className?: string }>) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <rect x="4" y="4" width="56" height="56" rx="14" fill="hsl(var(--sunset-ink-2))" />
      <path d="M18 40a14 14 0 0 1 28 0" fill="hsl(var(--sunset-coral))" />
      <rect x="14" y="40" width="36" height="4" rx="2" fill="hsl(var(--sunset-amber))" />
      <rect x="22" y="48" width="20" height="3" rx="1.5" fill="hsl(var(--sunset-coral))" />
    </svg>
  );
}

const SHELL = 'mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8';
const FOOTER_LINK = 'text-amber-100/80 transition-colors hover:text-amber-300';

export default async function RootLayout({ children }: RootLayoutProps) {
  const [{ menus }, { label: rootLabel }, headerList] = await Promise.all([
    getTopLevelModuleMenus(),
    getRootNodeLabel(),
    headers(),
  ]);
  // 루트(홈) 라벨이 메뉴명과 겹치면 같은 이름이 나란히 두 번 보이지 않게
  // 홈 진입점은 '홈'으로 표시하고, 그래도 겹치면 로고 링크가 대신한다.
  const menuNames = new Set(menus.map((menu) => menu.name.trim()));
  const rootLabelCollides = menuNames.has(rootLabel.trim());
  const rootDisplayLabel = rootLabelCollides ? '홈' : rootLabel;
  const showRootLink = !(rootLabelCollides && menuNames.has(rootDisplayLabel));
  const themeId = headerList.get('x-theme-id')?.trim() ?? '';
  const themeShellProps = themeId.length > 0 ? { 'data-theme': themeId } : {};
  const year = new Date().getFullYear();

  return (
    <html lang="ko" suppressHydrationWarning className="h-full">
      <body className="h-screen overflow-hidden">
        <div className="flex h-full flex-col">
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-card-foreground focus:shadow-lg"
          >
            본문으로 바로가기
          </a>
          <header className="shrink-0">
            {/* 유틸리티 바: 대형 서비스의 최상단 보조 링크 줄 */}
            <div className="bg-[hsl(var(--sunset-ink))] text-amber-100/80">
              <div className={`${SHELL} flex h-9 items-center justify-between gap-4 text-xs`}>
                <p className="hidden truncate sm:block">
                  작성부터 결재·발행·검색 노출까지, 콘텐츠 운영의 전 과정
                </p>
                <p className="truncate font-medium sm:hidden">SUNSET CMS</p>
                <nav aria-label="보조 메뉴" className="flex shrink-0 items-center gap-4">
                  <Link href={withPublicPathSuffix('/contents')} className="whitespace-nowrap transition-colors hover:text-amber-300">
                    전체 콘텐츠
                  </Link>
                  <Link href={withPublicPathSuffix('/search')} className="whitespace-nowrap transition-colors hover:text-amber-300">
                    통합검색
                  </Link>
                  <Link href="/sitemap.xml" className="hidden whitespace-nowrap transition-colors hover:text-amber-300 sm:block">
                    사이트맵
                  </Link>
                </nav>
              </div>
            </div>
            {/* GNB: 로고 · 주 메뉴 · 검색 */}
            <div className="border-b border-border bg-card/95 shadow-sm">
              <div className={`${SHELL} flex flex-wrap items-center gap-x-6 gap-y-2 py-3 lg:h-[72px] lg:flex-nowrap lg:py-0`}>
                <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="SUNSET CMS 홈으로 이동">
                  <BrandMark />
                  <span className="leading-none">
                    <span className="block text-[19px] font-extrabold tracking-tight text-foreground">
                      SUNSET <span className="text-primary">CMS</span>
                    </span>
                    <span className="mt-1 block text-[11px] font-medium tracking-wide text-muted-foreground">
                      콘텐츠 운영 플랫폼
                    </span>
                  </span>
                </Link>
                <nav
                  aria-label="주 메뉴"
                  className="order-3 grid w-full grid-cols-3 gap-1 pb-1 lg:order-none lg:flex lg:w-auto lg:flex-1 lg:items-center lg:justify-center lg:pb-0"
                >
                  {showRootLink ? (
                    <Link href="/" className="rounded-full px-3.5 py-2 text-center text-[15px] font-semibold text-foreground transition-colors hover:bg-accent hover:text-accent-foreground lg:text-left">
                      {rootDisplayLabel}
                    </Link>
                  ) : null}
                  {menus.map((menu) => (
                    <Link
                      key={menu.id}
                      href={toMenuHref(menu.path)}
                      className="rounded-full px-3.5 py-2 text-center text-[15px] font-semibold text-foreground transition-colors hover:bg-accent hover:text-accent-foreground lg:text-left"
                    >
                      {menu.name}
                    </Link>
                  ))}
                </nav>
                <form action={withPublicPathSuffix('/search')} method="get" role="search" className="ml-auto shrink-0 lg:ml-0">
                  <label className="flex h-10 items-center gap-2 rounded-full border border-input bg-background pl-4 pr-1.5 transition-colors focus-within:border-primary/60">
                    <span className="sr-only">통합검색</span>
                    <input
                      type="search"
                      name="q"
                      placeholder="무엇을 찾으세요?"
                      className="w-28 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground sm:w-40 lg:w-44"
                    />
                    <button
                      type="submit"
                      aria-label="검색"
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity hover:opacity-90"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4" aria-hidden="true" focusable="false">
                        <circle cx="11" cy="11" r="7" />
                        <path d="m20 20-3.5-3.5" />
                      </svg>
                    </button>
                  </label>
                </form>
              </div>
            </div>
          </header>
          <div className="subtle-scrollbar min-h-0 flex-1 overflow-y-auto bg-background" {...themeShellProps}>
            <div className="flex min-h-full flex-col">
              <main id="main-content" className="flex-1">
                <div className={`${SHELL} py-6 sm:py-8`}>
                  <BannerSlot placement={BANNER_PLACEMENTS.commonTop} />
                  {children}
                </div>
              </main>
              <PopupModal />
              <footer className="shrink-0 bg-[hsl(var(--sunset-ink))] text-amber-50">
                <div className={`${SHELL} py-10 sm:py-12`}>
                  <div className="grid gap-10 sm:grid-cols-2 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
                    <div>
                      <Link href="/" className="flex items-center gap-2.5" aria-label="SUNSET CMS 홈으로 이동">
                        <BrandMark className="h-10 w-10" />
                        <span className="text-lg font-extrabold tracking-tight">
                          SUNSET <span className="text-amber-400">CMS</span>
                        </span>
                      </Link>
                      <p className="mt-4 max-w-xs break-keep text-sm leading-relaxed text-amber-100/70">
                        작성, 결재, 발행, 검색·AI 노출까지 콘텐츠 운영의 전 과정을 하나의 흐름으로 관리합니다.
                      </p>
                    </div>
                    <nav aria-label="푸터 주 메뉴">
                      <h2 className="text-sm font-bold tracking-wide text-amber-300">메뉴</h2>
                      <ul className="mt-4 space-y-2.5 text-sm">
                        <li><Link href="/" className={FOOTER_LINK}>홈</Link></li>
                        {menus.map((menu) => (
                          <li key={menu.id}>
                            <Link href={toMenuHref(menu.path)} className={FOOTER_LINK}>{menu.name}</Link>
                          </li>
                        ))}
                      </ul>
                    </nav>
                    <nav aria-label="푸터 바로가기">
                      <h2 className="text-sm font-bold tracking-wide text-amber-300">바로가기</h2>
                      <ul className="mt-4 space-y-2.5 text-sm">
                        <li><Link href={withPublicPathSuffix('/contents')} className={FOOTER_LINK}>전체 콘텐츠</Link></li>
                        <li><Link href={withPublicPathSuffix('/search')} className={FOOTER_LINK}>통합검색</Link></li>
                        <li><Link href="/sitemap.xml" className={FOOTER_LINK}>사이트맵</Link></li>
                        <li><Link href="/robots.txt" className={FOOTER_LINK}>검색 로봇 안내</Link></li>
                      </ul>
                    </nav>
                    <div>
                      <h2 className="text-sm font-bold tracking-wide text-amber-300">이용 안내</h2>
                      <ul className="mt-4 space-y-2.5 text-sm text-amber-100/80">
                        <li className="break-keep leading-relaxed">공지사항에서 운영 정책과 변경 사항을 먼저 확인하세요.</li>
                        <li className="break-keep leading-relaxed">사용법이 궁금하면 가이드와 FAQ를 순서대로 살펴보세요.</li>
                      </ul>
                    </div>
                  </div>
                  <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-amber-100/60 sm:flex-row sm:items-center">
                    <p>&copy; {year} SUNSET CMS. All rights reserved.</p>
                    <p>게시된 콘텐츠의 저작권은 각 작성자와 운영 주체에 있습니다.</p>
                  </div>
                </div>
              </footer>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
