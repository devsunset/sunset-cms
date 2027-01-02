'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { type Branding,DEFAULT_BRAND_NAME } from '../lib/branding';
import { CONSENT_REOPEN_EVENT } from '../lib/consent';
import { chromeStrings, type SiteLocale } from '../lib/locale';
import {
  findCurrentSection,
  normalizeNodePath,
  type SiteMenuNode,
} from '../lib/site-tree';
import { LanguageSwitcher } from './LanguageSwitcher';

export type { SiteMenuNode };

/*
 * 공개 사이트 헤더·푸터 (클라이언트).
 * 현재 메뉴 표시는 usePathname으로 판정한다. 루트 레이아웃은 소프트
 * 내비게이션(Link 이동)에서 다시 렌더되지 않으므로, 서버 헤더(x-pathname)로
 * 판정하면 처음 연 페이지의 메뉴가 계속 선택된 것으로 남는다.
 * 흰 배경 + 잉크 + 앰버 1색. 활성 메뉴는 잉크 글자 + 앰버 밑줄.
 * 메뉴 트리(menuTree)가 있으면 GNB 메가메뉴(2~3단계)·섹션 LNB·모바일
 * 아코디언을 구성하고, 없으면 1단계 메뉴만으로 동작한다.
 * 푸터는 사이트 메뉴를 다시 나열하지 않고 브랜드·바로가기·저작권만 둔다.
 */
const SHELL =
  'mx-auto w-full max-w-[var(--sunset-content-width,1240px)] px-4 sm:px-6 lg:px-8';
const FOOTER_LINK =
  'inline-flex min-h-11 items-center text-sm text-muted-foreground transition-colors hover:text-foreground';
const GNB_LINK =
  'inline-flex h-12 items-center px-4 text-[15px] font-medium tracking-tight text-muted-foreground transition-colors hover:text-foreground xl:px-5';
const GNB_LINK_CURRENT =
  'font-semibold text-foreground shadow-[inset_0_-2px_0_var(--brand-primary,hsl(var(--sunset-amber)))]';

export type SiteMenuItem = Readonly<{
  id: string;
  name: string;
  href: string;
  /** 메뉴 판정용 경로 첫 구간. 홈은 빈 문자열. */
  segment: string;
}>;

/** 브랜드 심볼: 콘텐츠 그리드. 파비콘(icon.svg)·새 로고와 같은 도형이다. */
function BrandMark({
  className = 'h-11 w-11',
}: Readonly<{ className?: string }>) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <rect x="10.24" y="10.24" width="12.8" height="12.8" rx="2.56" fill="currentColor" />
      <rect x="25.6" y="10.24" width="12.8" height="12.8" rx="2.56" fill="currentColor" />
      <rect x="40.96" y="10.24" width="12.8" height="12.8" rx="2.56" fill="currentColor" />
      <rect x="10.24" y="25.6" width="12.8" height="12.8" rx="2.56" fill="currentColor" />
      <rect x="25.6" y="25.6" width="12.8" height="12.8" rx="2.56" fill="#B08D57" />
      <rect x="41.96" y="26.6" width="10.8" height="10.8" rx="2" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" />
      <rect x="10.24" y="40.96" width="12.8" height="12.8" rx="2.56" fill="currentColor" />
      <rect x="25.6" y="40.96" width="12.8" height="12.8" rx="2.56" fill="currentColor" />
      <rect x="40.96" y="40.96" width="12.8" height="12.8" rx="2.56" fill="currentColor" />
    </svg>
  );
}

function SearchIcon({
  className = 'h-5 w-5',
}: Readonly<{ className?: string }>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

/** 현재 경로 첫 구간(.html 접미사 제거). '/'는 빈 문자열. */
function useCurrentSegment(): string {
  const pathname = usePathname() ?? '/';
  const internal = pathname.endsWith('.html')
    ? pathname.slice(0, -'.html'.length) || '/'
    : pathname;
  return internal.replace(/^\/+|\/+$/g, '').split('/')[0] ?? '';
}

export function SiteHeader({
  gnbItems: rawItems,
  contentsHref,
  searchHref,
  menuTree = [],
  sitemapHref = '/sitemap',
  locale = 'ko',
  branding,
  showSearch = true,
  showSitemap = true,
}: Readonly<{
  branding?: Branding;
  gnbItems: readonly SiteMenuItem[];
  contentsHref: string;
  searchHref: string;
  menuTree?: readonly SiteMenuNode[];
  sitemapHref?: string;
  locale?: SiteLocale;
  /** 사이트 설정에서 검색을 끄면 검색 진입점을 모두 숨긴다. */
  showSearch?: boolean;
  /** 사이트 설정에서 사이트맵을 끄면 사이트맵 링크를 숨긴다. */
  showSitemap?: boolean;
}>) {
  const strings = chromeStrings(locale);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const pathname = usePathname() ?? '/';
  const currentSection = findCurrentSection(menuTree, pathname);
  const currentPath = normalizeNodePath(
    pathname.endsWith('.html') ? pathname.slice(0, -'.html'.length) : pathname,
  );
  // 같은 첫 구간을 쓰는 메뉴가 여럿이면 첫 메뉴를 유지하고, 외부 링크 메뉴는
  // 현재 경로 판정에서 제외한다(덮어쓰기로 엉뚱한 하위 메뉴가 붙는 것 방지).
  const treeBySegment = new Map<string, SiteMenuNode>();
  for (const node of menuTree) {
    const segment = node.path.split('/')[0] ?? '';
    if (!node.external && segment && !treeBySegment.has(segment)) {
      treeBySegment.set(segment, node);
    }
  }
  const treeById = new Map(menuTree.map((node) => [node.id, node]));
  const currentSegment = useCurrentSegment();
  const isUtilityCurrent = (segment: string) => currentSegment === segment;
  const gnbItems = rawItems.map((item) => {
    const node = treeById.get(item.id);
    let current = item.segment === currentSegment;
    if (node) {
      current = !node.external && currentSection?.id === node.id;
    }
    return { ...item, current };
  });
  const isPathCurrent = (path: string) =>
    currentPath === path || currentPath.startsWith(`${path}/`);
  const ariaCurrentFor = (path: string): 'page' | 'true' | undefined => {
    if (currentPath === path) return 'page';
    return isPathCurrent(path) ? 'true' : undefined;
  };
  return (
    <header className="sunset-region-header bg-card shrink-0">
      {/*
        유틸리티 바: 보조 링크만 얇게.
        640px 미만에서는 보조 링크가 이미 숨겨져 언어만 남으므로 바를
        접는다. 섹션 LNB까지 붙는 목록·상세에서 헤더가 150px로 커지는 것을
        막기 위해서다(마스헤드 68 + LNB 45 = 113px). 언어 전환은 모바일
        전체 메뉴 패널 하단에서 같은 기능으로 제공한다.
      */}
      <div className="sunset-region-utility border-border text-muted-foreground hidden border-b sm:block">
        <div
          className={`${SHELL} flex h-9 items-center justify-end gap-4 text-xs`}
        >
          <nav
            aria-label={strings.utilityNav}
            className="flex shrink-0 items-center gap-4"
          >
            <Link
              href={contentsHref}
              className={`hover:text-foreground hidden min-h-9 items-center whitespace-nowrap transition-colors sm:inline-flex ${isUtilityCurrent('contents') ? 'text-foreground font-semibold' : ''}`}
            >
              {strings.allContents}
            </Link>
            {showSearch ? (
              <>
                <span
                  aria-hidden="true"
                  className="bg-border hidden h-3 w-px sm:block"
                />
                <Link
                  href={searchHref}
                  aria-current={isUtilityCurrent('search') ? 'page' : undefined}
                  className={`hover:text-foreground hidden min-h-9 items-center whitespace-nowrap transition-colors sm:inline-flex ${isUtilityCurrent('search') ? 'text-foreground font-semibold' : ''}`}
                >
                  {strings.search}
                </Link>
              </>
            ) : null}
            {showSitemap ? (
              <>
                <span
                  aria-hidden="true"
                  className="bg-border hidden h-3 w-px sm:block"
                />
                <Link
                  href={sitemapHref}
                  aria-current={isUtilityCurrent('sitemap') ? 'page' : undefined}
                  className={`hover:text-foreground hidden min-h-9 items-center whitespace-nowrap transition-colors sm:inline-flex ${isUtilityCurrent('sitemap') ? 'text-foreground font-semibold' : ''}`}
                >
                  {strings.sitemap}
                </Link>
              </>
            ) : null}
            <span
              aria-hidden="true"
              className="bg-border hidden h-3 w-px sm:block"
            />
            <LanguageSwitcher locale={locale} ariaLabel={strings.languageNav} />
          </nav>
        </div>
      </div>
      {/* 마스헤드: 큰 로고와 검색. 모바일은 검색 아이콘+전체메뉴로 접는다. */}
      <div className={`sunset-region-masthead ${SHELL} flex items-center gap-3 py-3 lg:py-4`}>
        <Link
          href="/"
          className="flex min-h-11 shrink-0 items-center gap-3"
          aria-label={strings.homeAria}
        >
          {branding?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={branding.logoUrl} alt="" className="h-9 w-9 object-contain lg:h-10 lg:w-10" />
          ) : (
            <BrandMark className="h-9 w-9 lg:h-10 lg:w-10" />
          )}
          <span className="leading-none">
            <span className="text-foreground block text-xl font-semibold tracking-tight lg:text-2xl">
              {branding?.name ?? DEFAULT_BRAND_NAME}
            </span>
          </span>
        </Link>
        {showSearch ? (
        <form
          action={searchHref}
          method="get"
          role="search"
          className="ml-auto hidden shrink-0 lg:block"
        >
          <label className="border-input bg-background focus-within:border-foreground flex h-11 items-stretch overflow-hidden rounded-full border transition-colors">
            <span className="sr-only">{strings.search}</span>
            <input
              type="search"
              name="q"
              placeholder={strings.searchPlaceholder}
              className="text-foreground placeholder:text-muted-foreground w-56 bg-transparent px-4 text-sm outline-none xl:w-64"
            />
            <button
              type="submit"
              className="text-foreground hover:text-primary inline-flex shrink-0 items-center gap-1.5 px-4 text-sm font-medium transition-colors"
            >
              <SearchIcon className="h-4 w-4" />
              {strings.searchButton}
            </button>
          </label>
        </form>
        ) : null}
        <div className="ml-auto flex shrink-0 items-center gap-2 lg:hidden">
          {showSearch ? (
            <Link
              href={searchHref}
              aria-label={strings.search}
              className="border-border text-foreground hover:border-foreground inline-flex h-11 w-11 items-center justify-center rounded-full border transition-colors"
            >
              <SearchIcon />
            </Link>
          ) : null}
          <details className="group relative">
            <summary
              aria-label={strings.allMenuOpen}
              className="bg-foreground text-background hover:bg-primary hover:text-primary-foreground inline-flex h-11 cursor-pointer list-none items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors [&::-webkit-details-marker]:hidden"
            >
              {strings.allMenu}
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                className="h-4 w-4 transition-transform group-open:rotate-180"
                aria-hidden="true"
                focusable="false"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </summary>
            <div className="sunset-region-lnb border-border bg-card absolute top-[calc(100%+8px)] right-0 z-40 w-[min(320px,calc(100vw-2rem))] rounded-xl border p-3 shadow-lg">
              {showSearch ? (
              <form action={searchHref} method="get" role="search">
                <label className="border-input bg-background focus-within:border-foreground flex h-11 items-stretch overflow-hidden rounded-full border">
                  <span className="sr-only">{strings.search}</span>
                  <input
                    type="search"
                    name="q"
                    placeholder={strings.searchPlaceholder}
                    className="text-foreground placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent px-3.5 text-sm outline-none"
                  />
                  <button
                    type="submit"
                    aria-label={strings.searchButton}
                    className="text-foreground hover:text-primary inline-flex w-11 shrink-0 items-center justify-center transition-colors"
                  >
                    <SearchIcon className="h-4 w-4" />
                  </button>
                </label>
              </form>
              ) : null}
              <nav
                aria-label={strings.allMenu}
                className="mt-2 max-h-[70dvh] overflow-y-auto"
              >
                {gnbItems.map((item) => {
                  const node = treeBySegment.get(item.segment);
                  const children = node?.children ?? [];
                  if (children.length === 0) {
                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        aria-current={item.current ? 'page' : undefined}
                        className={`text-muted-foreground hover:bg-muted hover:text-foreground flex min-h-11 items-center rounded-lg px-3 text-[15px] font-medium transition-colors ${item.current ? 'text-foreground font-semibold shadow-[inset_0_-2px_0_var(--brand-primary,hsl(var(--sunset-amber)))]' : ''}`}
                      >
                        {item.name}
                      </Link>
                    );
                  }
                  return (
                    <details
                      key={item.id}
                      className="group/item"
                      open={item.current}
                    >
                      <summary className="text-foreground hover:bg-muted flex min-h-11 cursor-pointer list-none items-center justify-between rounded-lg px-3 text-[15px] font-semibold [&::-webkit-details-marker]:hidden">
                        {item.name}
                        <span
                          aria-hidden="true"
                          className="text-muted-foreground transition-transform group-open/item:rotate-180"
                        >
                          ▾
                        </span>
                      </summary>
                      <ul className="sunset-region-lnb border-border ml-3 border-l pl-2">
                        <li>
                          <Link
                            href={item.href}
                            className="text-primary flex min-h-11 items-center rounded-lg px-3 text-sm font-medium"
                          >
                            {strings.viewAll(item.name)}
                          </Link>
                        </li>
                        {children.map((child) => (
                          <li key={child.id}>
                            <Link
                              href={child.href}
                              aria-current={
                                currentPath === child.path ? 'page' : undefined
                              }
                              className={`text-muted-foreground hover:text-foreground flex min-h-11 items-center rounded-lg px-3 text-sm transition-colors ${currentPath === child.path ? 'text-foreground font-semibold' : ''}`}
                            >
                              {child.name}
                            </Link>
                            {child.children.length > 0 ? (
                              <ul className="ml-3">
                                {child.children.map((grand) => (
                                  <li key={grand.id}>
                                    <Link
                                      href={grand.href}
                                      aria-current={ariaCurrentFor(grand.path)}
                                      className={`text-muted-foreground hover:text-foreground flex min-h-11 items-center rounded-lg px-3 text-sm transition-colors ${isPathCurrent(grand.path) ? 'text-foreground font-semibold' : ''}`}
                                    >
                                      {grand.name}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </details>
                  );
                })}
                <Link
                  href={contentsHref}
                  aria-current={
                    isUtilityCurrent('contents') ? 'page' : undefined
                  }
                  className={`text-muted-foreground hover:bg-muted hover:text-foreground flex min-h-11 items-center rounded-lg px-3 text-[15px] font-medium transition-colors ${isUtilityCurrent('contents') ? 'text-foreground font-semibold shadow-[inset_0_-2px_0_var(--brand-primary,hsl(var(--sunset-amber)))]' : ''}`}
                >
                  {strings.allContents}
                </Link>
                {showSitemap ? (
                  <Link
                    href={sitemapHref}
                    className={`text-muted-foreground hover:bg-muted hover:text-foreground flex min-h-11 items-center rounded-lg px-3 text-[15px] font-medium transition-colors ${isUtilityCurrent('sitemap') ? 'text-foreground font-semibold shadow-[inset_0_-2px_0_var(--brand-primary,hsl(var(--sunset-amber)))]' : ''}`}
                  >
                    {strings.sitemap}
                  </Link>
                ) : null}
              </nav>
              {/* 유틸리티 바가 접히는 640px 미만에서만 언어 전환을 여기에 둔다. */}
              <div className="border-border mt-2 flex items-center justify-between gap-3 border-t px-3 pt-2 sm:hidden">
                <span className="text-muted-foreground text-[15px] font-medium">
                  {strings.languageNav}
                </span>
                <LanguageSwitcher
                  locale={locale}
                  ariaLabel={strings.languageNav}
                  size="touch"
                />
              </div>
            </div>
          </details>
        </div>
      </div>
      {/* GNB 행: 헤어라인 사이, 데스크톱 전용. 전 메뉴 호버로 같은 메가 패널을
          열고, 하위 메뉴가 많아도 패널 안에서 스크롤해 전부 닿을 수 있다.
          하단 섹션 표시는 두지 않는다. */}
      <div
        className="border-border relative hidden border-y lg:block"
        onMouseLeave={() => setOpenMenuId(null)}
      >
        <nav
          aria-label={strings.mainNav}
          className={`sunset-region-gnb ${SHELL} flex items-stretch`}
        >
          {gnbItems.map((item) => (
            <span
              key={item.id}
              className="flex"
              onMouseEnter={() => setOpenMenuId(item.id)}
              onFocus={() => setOpenMenuId(item.id)}
            >
              <Link
                href={item.href}
                aria-current={item.current ? 'page' : undefined}
                aria-haspopup="true"
                aria-expanded={openMenuId === item.id}
                className={`${GNB_LINK} ${item.current ? GNB_LINK_CURRENT : ''}`}
              >
                {item.name}
                <span
                  aria-hidden="true"
                  className="text-muted-foreground ml-1 text-[10px]"
                >
                  ▾
                </span>
              </Link>
            </span>
          ))}
          <span
            className="ml-auto flex"
            onMouseEnter={() => setOpenMenuId('all-contents')}
            onFocus={() => setOpenMenuId('all-contents')}
          >
            <Link
              href={contentsHref}
              aria-current={isUtilityCurrent('contents') ? 'page' : undefined}
              aria-haspopup="true"
              aria-expanded={openMenuId === 'all-contents'}
              className={`${GNB_LINK} ${isUtilityCurrent('contents') ? GNB_LINK_CURRENT : ''}`}
            >
              {strings.allContents}
              <span
                aria-hidden="true"
                className="text-muted-foreground ml-1 text-[10px]"
              >
                ▾
              </span>
            </Link>
          </span>
        </nav>
        {[
          ...gnbItems.map((item) => ({
            id: item.id,
            name: item.name,
            href: item.href,
            children: treeBySegment.get(item.segment)?.children ?? menuTree,
          })),
          {
            id: 'all-contents',
            name: strings.allContents,
            href: contentsHref,
            children: menuTree,
          },
        ].map((panel) =>
          openMenuId === panel.id ? (
            <div
              key={`mega-${panel.id}`}
              className="sunset-region-megamenu sunset-region-lnb border-border bg-card absolute inset-x-0 top-full z-40 border-b shadow-[0_24px_48px_-24px_hsl(var(--sunset-shadow)/0.35)]"
              onMouseEnter={() => setOpenMenuId(panel.id)}
            >
              <div className={`${SHELL} max-h-[70dvh] overflow-y-auto py-8`}>
                <Link
                  href={panel.href}
                  className="text-foreground inline-flex min-h-11 items-center text-xl font-semibold tracking-tight underline-offset-4 hover:underline"
                >
                  {strings.viewAll(panel.name)}
                </Link>
                <ul className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {panel.children.map((child) => (
                    <li key={child.id} className="min-w-0">
                      <Link
                        href={child.href}
                        aria-current={
                          currentPath === child.path ? 'page' : undefined
                        }
                        className={`text-foreground inline-flex min-h-11 items-center text-[15px] font-semibold tracking-tight underline-offset-4 hover:underline ${currentPath === child.path ? 'text-primary' : ''}`}
                      >
                        {child.name}
                      </Link>
                      {child.children.length > 0 ? (
                        <ul>
                          {child.children.map((grand) => (
                            <li key={grand.id}>
                              <Link
                                href={grand.href}
                                aria-current={ariaCurrentFor(grand.path)}
                                className={`text-muted-foreground hover:text-foreground inline-flex min-h-9 items-center text-sm transition-colors ${isPathCurrent(grand.path) ? 'text-foreground font-semibold' : ''}`}
                              >
                                {grand.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null,
        )}
      </div>
    </header>
  );
}

export function SiteFooter({
  year,
  contentsHref,
  searchHref,
  sitemapHref = '/sitemap',
  locale = 'ko',
  branding,
  showSearch = true,
  showSitemap = true,
  privacyHref = null,
  showConsentWithdraw = false,
}: Readonly<{
  branding?: Branding;
  year: number;
  contentsHref: string;
  searchHref: string;
  sitemapHref?: string;
  locale?: SiteLocale;
  showSearch?: boolean;
  showSitemap?: boolean;
  /** 공개 처리방침 경로. 비공개면 null로 숨긴다. */
  privacyHref?: string | null;
  /** 동의 철회 버튼 표시 여부(처리방침 공개 시). */
  showConsentWithdraw?: boolean;
}>) {
  const strings = chromeStrings(locale);
  const currentSegment = useCurrentSegment();
  return (
    <footer className="sunset-region-footer border-border bg-background shrink-0 border-t">
      <div className={SHELL}>
        <div className="flex flex-col gap-6 py-10 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <Link
              href="/"
              className="flex min-h-11 items-center gap-3"
              aria-label={strings.homeAria}
            >
              {branding?.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={branding.logoUrl} alt="" className="h-9 w-9 object-contain" />
              ) : (
                <BrandMark className="h-9 w-9" />
              )}
              <span className="text-foreground text-xl font-semibold tracking-tight">
                {branding?.name ?? DEFAULT_BRAND_NAME}
              </span>
            </Link>
            <p className="text-muted-foreground mt-3 max-w-xs text-sm leading-relaxed break-keep">
              {strings.footerIntro}
            </p>
          </div>
          <nav aria-label={strings.footerShortcutNav}>
            <ul className="flex flex-wrap items-center gap-x-6">
              <li>
                <Link href={contentsHref} className={FOOTER_LINK}>
                  {strings.allContents}
                </Link>
              </li>
              {showSearch ? (
                <li>
                  <Link href={searchHref} className={FOOTER_LINK}>
                    {strings.search}
                  </Link>
                </li>
              ) : null}
              {showSitemap ? (
                <li>
                  <Link
                    href={sitemapHref}
                    aria-current={
                      currentSegment === 'sitemap' ? 'page' : undefined
                    }
                    className={`${FOOTER_LINK} ${currentSegment === 'sitemap' ? 'text-foreground font-semibold' : ''}`}
                  >
                    {strings.sitemap}
                  </Link>
                </li>
              ) : null}
              {privacyHref ? (
                <li>
                  <Link
                    href={privacyHref}
                    aria-current={
                      currentSegment === 'privacy' ? 'page' : undefined
                    }
                    className={`${FOOTER_LINK} ${currentSegment === 'privacy' ? 'text-foreground font-semibold' : ''}`}
                  >
                    {strings.privacyPolicy}
                  </Link>
                </li>
              ) : null}
              {showConsentWithdraw ? (
                <li>
                  <button
                    type="button"
                    className={FOOTER_LINK}
                    onClick={() =>
                      window.dispatchEvent(new Event(CONSENT_REOPEN_EVENT))
                    }
                  >
                    {strings.consentWithdraw}
                  </button>
                </li>
              ) : null}
            </ul>
          </nav>
        </div>
        <div className="border-border text-muted-foreground flex flex-col items-start justify-between gap-2 border-t py-6 text-xs sm:flex-row sm:items-center">
          <p>&copy; {year} {branding?.name ?? DEFAULT_BRAND_NAME}. All rights reserved.</p>
          <p>{strings.copyrightNote}</p>
        </div>
      </div>
    </footer>
  );
}
