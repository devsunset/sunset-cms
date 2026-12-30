'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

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
 * 아코디언·푸터 사이트맵을 구성하고, 없으면 1단계 메뉴만으로 동작한다.
 */
const SHELL = 'mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8';
const FOOTER_LINK =
  'inline-flex min-h-11 items-center text-sm text-muted-foreground transition-colors hover:text-foreground';
const FOOTER_HEADING =
  'text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground';
const GNB_LINK =
  'inline-flex h-12 items-center px-4 text-[15px] font-medium tracking-tight text-muted-foreground transition-colors hover:text-foreground xl:px-5';
const GNB_LINK_CURRENT =
  'font-semibold text-foreground shadow-[inset_0_-2px_0_hsl(var(--sunset-amber))]';

export type SiteMenuItem = Readonly<{
  id: string;
  name: string;
  href: string;
  /** 메뉴 판정용 경로 첫 구간. 홈은 빈 문자열. */
  segment: string;
}>;

export type SiteFooterMenu = Readonly<{
  id: string;
  name: string;
  href: string;
  segment: string;
}>;

export type SiteGuideMenu = Readonly<{
  id: string;
  href: string;
  guideLabel: string;
}>;

/** 브랜드 심볼: 지평선 위로 지는 해(선셋). 파비콘(icon.svg)·새 로고와 같은 도형이다. */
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
      <rect x="2" y="2" width="60" height="60" rx="14" fill="#18181B" />
      <path d="M19 39a13 13 0 0 1 26 0Z" fill="#E29E28" />
      <rect x="13" y="39" width="38" height="3.5" rx="1.75" fill="#FAFAFA" />
      <rect
        x="22"
        y="47"
        width="20"
        height="3"
        rx="1.5"
        fill="#E29E28"
        opacity="0.55"
      />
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
}: Readonly<{
  gnbItems: readonly SiteMenuItem[];
  contentsHref: string;
  searchHref: string;
  menuTree?: readonly SiteMenuNode[];
  sitemapHref?: string;
  locale?: SiteLocale;
}>) {
  const strings = chromeStrings(locale);
  const pathname = usePathname() ?? '/';
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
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
    <header className="bg-card shrink-0">
      {/*
        유틸리티 바: 보조 링크만 얇게.
        640px 미만에서는 보조 링크가 이미 숨겨져 언어만 남으므로 바를
        접는다. 섹션 LNB까지 붙는 목록·상세에서 헤더가 150px로 커지는 것을
        막기 위해서다(마스헤드 68 + LNB 45 = 113px). 언어 전환은 모바일
        전체 메뉴 패널 하단에서 같은 기능으로 제공한다.
      */}
      <div className="border-border text-muted-foreground hidden border-b sm:block">
        <div
          className={`${SHELL} flex h-9 items-center justify-end gap-4 text-xs`}
        >
          <nav
            aria-label={strings.utilityNav}
            className="flex shrink-0 items-center gap-4"
          >
            <Link
              href={contentsHref}
              className={`hidden min-h-9 items-center whitespace-nowrap transition-colors hover:text-foreground sm:inline-flex ${isUtilityCurrent('contents') ? 'text-foreground font-semibold' : ''}`}
            >
              {strings.allContents}
            </Link>
            <span aria-hidden="true" className="bg-border hidden h-3 w-px sm:block" />
            <Link
              href={searchHref}
              aria-current={isUtilityCurrent('search') ? 'page' : undefined}
              className={`hidden min-h-9 items-center whitespace-nowrap transition-colors hover:text-foreground sm:inline-flex ${isUtilityCurrent('search') ? 'text-foreground font-semibold' : ''}`}
            >
              {strings.search}
            </Link>
            <span
              aria-hidden="true"
              className="bg-border hidden h-3 w-px sm:block"
            />
            <Link
              href={sitemapHref}
              aria-current={isUtilityCurrent('sitemap') ? 'page' : undefined}
              className={`hidden min-h-9 items-center whitespace-nowrap transition-colors hover:text-foreground sm:inline-flex ${isUtilityCurrent('sitemap') ? 'text-foreground font-semibold' : ''}`}
            >
              {strings.sitemap}
            </Link>
            <span aria-hidden="true" className="bg-border hidden h-3 w-px sm:block" />
            <LanguageSwitcher locale={locale} ariaLabel={strings.languageNav} />
          </nav>
        </div>
      </div>
      {/* 마스헤드: 큰 로고와 검색. 모바일은 검색 아이콘+전체메뉴로 접는다. */}
      <div className={`${SHELL} flex items-center gap-3 py-3 lg:py-4`}>
        <Link
          href="/"
          className="flex min-h-11 shrink-0 items-center gap-3"
          aria-label={strings.homeAria}
        >
          <BrandMark className="h-9 w-9 lg:h-10 lg:w-10" />
          <span className="leading-none">
            <span className="text-foreground block text-xl font-semibold tracking-tight lg:text-2xl">
              SUNSET CMS
            </span>
          </span>
        </Link>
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
        <div className="ml-auto flex shrink-0 items-center gap-2 lg:hidden">
          <Link
            href={searchHref}
            aria-label={strings.search}
            className="border-border text-foreground hover:border-foreground inline-flex h-11 w-11 items-center justify-center rounded-full border transition-colors"
          >
            <SearchIcon />
          </Link>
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
            <div className="border-border bg-card absolute top-[calc(100%+8px)] right-0 z-40 w-[min(320px,calc(100vw-2rem))] rounded-xl border p-3 shadow-lg">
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
                        className={`text-muted-foreground hover:bg-muted hover:text-foreground flex min-h-11 items-center rounded-lg px-3 text-[15px] font-medium transition-colors ${item.current ? 'text-foreground font-semibold shadow-[inset_0_-2px_0_hsl(var(--sunset-amber))]' : ''}`}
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
                      <ul className="border-border ml-3 border-l pl-2">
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
                  className={`text-muted-foreground hover:bg-muted hover:text-foreground flex min-h-11 items-center rounded-lg px-3 text-[15px] font-medium transition-colors ${isUtilityCurrent('contents') ? 'text-foreground font-semibold shadow-[inset_0_-2px_0_hsl(var(--sunset-amber))]' : ''}`}
                >
                  {strings.allContents}
                </Link>
                <Link
                  href={sitemapHref}
                  className={`text-muted-foreground hover:bg-muted hover:text-foreground flex min-h-11 items-center rounded-lg px-3 text-[15px] font-medium transition-colors ${isUtilityCurrent('sitemap') ? 'text-foreground font-semibold shadow-[inset_0_-2px_0_hsl(var(--sunset-amber))]' : ''}`}
                >
                  {strings.sitemap}
                </Link>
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
      {/* GNB 행: 헤어라인 사이, 데스크톱 전용. 하위 메뉴가 있으면 메가메뉴를 펼친다. */}
      <div
        className="border-border relative hidden border-y lg:block"
        onMouseLeave={() => setOpenMenuId(null)}
      >
        <nav aria-label={strings.mainNav} className={`${SHELL} flex items-stretch`}>
          {gnbItems.map((item) => {
            const node = treeBySegment.get(item.segment);
            const hasChildren = (node?.children.length ?? 0) > 0;
            return (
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
                  {hasChildren ? (
                    <span
                      aria-hidden="true"
                      className="text-muted-foreground ml-1 text-[10px]"
                    >
                      ▾
                    </span>
                  ) : null}
                </Link>
              </span>
            );
          })}
          <Link
            href={contentsHref}
            aria-current={isUtilityCurrent('contents') ? 'page' : undefined}
            className={`${GNB_LINK} ml-auto ${isUtilityCurrent('contents') ? GNB_LINK_CURRENT : ''}`}
            onMouseEnter={() => setOpenMenuId('all-contents')}
            onFocus={() => setOpenMenuId('all-contents')}
            aria-haspopup="true"
            aria-expanded={openMenuId === 'all-contents'}
          >
            {strings.allContents}
          </Link>
        </nav>
        {gnbItems.map((item) => {
          const node = treeBySegment.get(item.segment);
          if (openMenuId !== item.id) {
            return null;
          }
          return (
            <div
              key={`mega-${item.id}`}
              className="border-border bg-card absolute inset-x-0 top-full z-40 border-b shadow-[0_24px_48px_-24px_hsl(var(--sunset-shadow)/0.35)]"
              onMouseEnter={() => setOpenMenuId(item.id)}
            >
              <div
                className={`${SHELL} grid gap-10 py-8 lg:grid-cols-[220px_1fr]`}
              >
                <div>
                  <Link
                    href={item.href}
                    className="text-foreground inline-flex min-h-11 items-center text-xl font-semibold tracking-tight underline-offset-4 hover:underline"
                  >
                    {strings.viewAll(item.name)}
                  </Link>
                </div>
                <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
                  {(node?.children ?? []).map((child) => (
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
          );
        })}
        {openMenuId === 'all-contents' ? (
          <div
            className="border-border bg-card absolute inset-x-0 top-full z-40 border-b shadow-[0_24px_48px_-24px_hsl(var(--sunset-shadow)/0.35)]"
            onMouseEnter={() => setOpenMenuId('all-contents')}
          >
            <div className={`${SHELL} grid gap-10 py-8 lg:grid-cols-[220px_1fr]`}>
              <div>
                <Link
                  href={contentsHref}
                  className="text-foreground inline-flex min-h-11 items-center text-xl font-semibold tracking-tight underline-offset-4 hover:underline"
                >
                  {strings.viewAll(strings.allContents)}
                </Link>
              </div>
              <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
                {menuTree.map((node) => (
                  <li key={node.id}>
                    <Link
                      href={node.href}
                      className="text-foreground inline-flex min-h-11 items-center text-[15px] font-semibold tracking-tight underline-offset-4 hover:underline"
                    >
                      {node.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}
      </div>
      {/* 섹션 LNB: 현재 1단계 메뉴에 하위 메뉴가 있을 때만 표시한다. */}
      {currentSection && currentSection.children.length > 0 ? (
        <div className="border-border bg-background border-b">
          <nav
            aria-label={strings.sectionNav(currentSection.name)}
            className={`${SHELL} flex items-center gap-1 overflow-x-auto`}
          >
            <Link
              href={currentSection.href}
              aria-current={
                currentPath === currentSection.path ? 'page' : undefined
              }
              className={`inline-flex h-11 shrink-0 items-center px-3 text-sm font-semibold whitespace-nowrap transition-colors ${currentPath === currentSection.path ? 'text-foreground shadow-[inset_0_-2px_0_hsl(var(--sunset-amber))]' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {strings.viewSectionAll(currentSection.name)}
            </Link>
            {currentSection.children.map((child) => {
              const active =
                currentPath === child.path ||
                currentPath.startsWith(`${child.path}/`);
              return (
                <Link
                  key={child.id}
                  href={child.href}
                  aria-current={ariaCurrentFor(child.path)}
                  className={`inline-flex h-11 shrink-0 items-center px-3 text-sm whitespace-nowrap transition-colors ${active ? 'text-foreground font-semibold shadow-[inset_0_-2px_0_hsl(var(--sunset-amber))]' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  {child.name}
                </Link>
              );
            })}
          </nav>
        </div>
      ) : (
        <div className="border-border border-b lg:hidden" aria-hidden="true" />
      )}
    </header>
  );
}

export function SiteFooter({
  menus,
  guideMenus,
  year,
  contentsHref,
  searchHref,
  menuTree = [],
  sitemapHref = '/sitemap',
  locale = 'ko',
}: Readonly<{
  menus: readonly SiteFooterMenu[];
  guideMenus: readonly SiteGuideMenu[];
  year: number;
  contentsHref: string;
  searchHref: string;
  menuTree?: readonly SiteMenuNode[];
  sitemapHref?: string;
  locale?: SiteLocale;
}>) {
  const strings = chromeStrings(locale);
  const currentSegment = useCurrentSegment();
  const isMenuCurrent = (segment: string) =>
    currentSegment !== '' && segment === currentSegment;
  // 푸터 메뉴는 사이트맵 트리 하나로만 보여 준다. 트리가 있을 때 아래
  // 메뉴·이용 안내 열을 또 두면 같은 메뉴가 두 번 나온다.
  const hasMenuTree = menuTree.some((node) => node.children.length > 0);
  return (
    <footer className="border-border bg-background shrink-0 border-t">
      <div className={`${SHELL} pt-12`}>
        {hasMenuTree ? (
          <nav
            aria-label={strings.footerSitemap}
            className="border-border mb-12 border-b pb-10"
          >
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
              {menuTree.map((node) => (
                <div key={node.id} className="min-w-0">
                  <Link
                    href={node.href}
                    className="text-foreground inline-flex min-h-11 items-center text-[15px] font-semibold tracking-tight underline-offset-4 hover:underline"
                  >
                    {node.name}
                  </Link>
                  {node.children.length > 0 ? (
                    <ul>
                      {(node?.children ?? []).map((child) => (
                        <li key={child.id}>
                          <Link href={child.href} className={FOOTER_LINK}>
                            {child.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </div>
          </nav>
        ) : null}
        <div className={`grid gap-10 pb-12 sm:grid-cols-2 ${hasMenuTree ? 'md:grid-cols-[1.5fr_1fr]' : 'md:grid-cols-[1.5fr_1fr_1fr_1fr]'}`}>
          <div>
            <Link
              href="/"
              className="flex min-h-11 items-center gap-3"
              aria-label={strings.homeAria}
            >
              <BrandMark className="h-9 w-9" />
              <span className="text-foreground text-xl font-semibold tracking-tight">
                SUNSET CMS
              </span>
            </Link>
            <p className="text-muted-foreground mt-4 max-w-xs text-sm leading-relaxed break-keep">
              {strings.footerIntro}
            </p>
          </div>
          {hasMenuTree ? null : (
          <nav aria-label={strings.footerMainNav}>
            <h2 className={FOOTER_HEADING}>{strings.menuHeading}</h2>
            <ul className="border-border mt-2 border-t pt-2">
              <li>
                <Link href="/" className={FOOTER_LINK}>
                  {strings.home}
                </Link>
              </li>
              {menus.map((menu) => (
                <li key={menu.id}>
                  <Link
                    href={menu.href}
                    className={`${FOOTER_LINK} ${isMenuCurrent(menu.segment) ? 'text-foreground font-semibold' : ''}`}
                  >
                    {menu.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          )}
          <nav aria-label={strings.footerShortcutNav}>
            <h2 className={FOOTER_HEADING}>{strings.shortcutHeading}</h2>
            <ul className="border-border mt-2 border-t pt-2">
              <li>
                <Link href={contentsHref} className={FOOTER_LINK}>
                  {strings.allContents}
                </Link>
              </li>
              <li>
                <Link href={searchHref} className={FOOTER_LINK}>
                  {strings.search}
                </Link>
              </li>
              <li>
                <Link
                  href={sitemapHref}
                  className={`${FOOTER_LINK} ${currentSegment === 'sitemap' ? 'text-foreground font-semibold' : ''}`}
                >
                  {strings.sitemap}
                </Link>
              </li>
            </ul>
          </nav>
          {!hasMenuTree && guideMenus.length > 0 ? (
            <nav aria-label={strings.footerGuideNav}>
              <h2 className={FOOTER_HEADING}>{strings.guideHeading}</h2>
              <ul className="border-border mt-2 border-t pt-2">
                {guideMenus.map((menu) => (
                  <li key={menu.id}>
                    <Link href={menu.href} className={FOOTER_LINK}>
                      {menu.guideLabel}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
        <div className="border-border text-muted-foreground flex flex-col items-start justify-between gap-2 border-t py-6 text-xs sm:flex-row sm:items-center">
          <p>&copy; {year} SUNSET CMS. All rights reserved.</p>
          <p>{strings.copyrightNote}</p>
        </div>
      </div>
    </footer>
  );
}
