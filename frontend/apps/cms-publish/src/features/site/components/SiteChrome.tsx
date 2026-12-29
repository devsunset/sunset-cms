'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/*
 * 공개 사이트 헤더·푸터 (클라이언트).
 * 현재 메뉴 표시는 usePathname으로 판정한다. 루트 레이아웃은 소프트
 * 내비게이션(Link 이동)에서 다시 렌더되지 않으므로, 서버 헤더(x-pathname)로
 * 판정하면 처음 연 페이지의 메뉴가 계속 선택된 것으로 남는다.
 * 흰 배경 + 잉크 + 앰버 1색. 활성 메뉴는 잉크 글자 + 앰버 밑줄.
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
const UTILITY_LINK =
  'inline-flex min-h-9 items-center whitespace-nowrap transition-colors hover:text-foreground';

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
  todayLabel,
  contentsHref,
  searchHref,
}: Readonly<{
  gnbItems: readonly SiteMenuItem[];
  todayLabel: string;
  contentsHref: string;
  searchHref: string;
}>) {
  const currentSegment = useCurrentSegment();
  const isUtilityCurrent = (segment: string) => currentSegment === segment;
  const gnbItems = rawItems.map((item) => ({
    ...item,
    current: item.segment === currentSegment,
  }));
  return (
    <header className="bg-card shrink-0">
      {/* 유틸리티 바: 날짜와 보조 링크만 얇게 */}
      <div className="border-border text-muted-foreground border-b">
        <div
          className={`${SHELL} flex h-9 items-center justify-between gap-4 text-xs`}
        >
          <p className="flex min-w-0 items-center gap-3">
            <span className="text-foreground shrink-0 font-medium">
              {todayLabel}
            </span>
            <span
              aria-hidden="true"
              className="bg-border hidden h-3 w-px md:block"
            />
            <span className="hidden truncate md:block">
              작성부터 결재·발행·검색 노출까지, 콘텐츠 운영의 전 과정
            </span>
          </p>
          <nav
            aria-label="보조 메뉴"
            className="flex shrink-0 items-center gap-4"
          >
            <Link
              href={contentsHref}
              aria-current={isUtilityCurrent('contents') ? 'page' : undefined}
              className={`${UTILITY_LINK} ${isUtilityCurrent('contents') ? 'text-foreground font-semibold' : ''}`}
            >
              전체 콘텐츠
            </Link>
            <span aria-hidden="true" className="bg-border h-3 w-px" />
            <Link
              href={searchHref}
              aria-current={isUtilityCurrent('search') ? 'page' : undefined}
              className={`${UTILITY_LINK} ${isUtilityCurrent('search') ? 'text-foreground font-semibold' : ''}`}
            >
              통합검색
            </Link>
            <span
              aria-hidden="true"
              className="bg-border hidden h-3 w-px sm:block"
            />
            <Link
              href="/sitemap.xml"
              className="hover:text-foreground hidden min-h-9 items-center whitespace-nowrap transition-colors sm:inline-flex"
            >
              사이트맵
            </Link>
          </nav>
        </div>
      </div>
      {/* 마스헤드: 큰 로고와 검색. 모바일은 검색 아이콘+전체메뉴로 접는다. */}
      <div className={`${SHELL} flex items-center gap-3 py-3 lg:py-4`}>
        <Link
          href="/"
          className="flex min-h-11 shrink-0 items-center gap-3"
          aria-label="SUNSET CMS 홈으로 이동"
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
            <span className="sr-only">통합검색</span>
            <input
              type="search"
              name="q"
              placeholder="무엇을 찾으세요?"
              className="text-foreground placeholder:text-muted-foreground w-56 bg-transparent px-4 text-sm outline-none xl:w-64"
            />
            <button
              type="submit"
              className="text-foreground hover:text-primary inline-flex shrink-0 items-center gap-1.5 px-4 text-sm font-medium transition-colors"
            >
              <SearchIcon className="h-4 w-4" />
              검색
            </button>
          </label>
        </form>
        <div className="ml-auto flex shrink-0 items-center gap-2 lg:hidden">
          <Link
            href={searchHref}
            aria-label="통합검색"
            aria-current={isUtilityCurrent('search') ? 'page' : undefined}
            className="border-border text-foreground hover:border-foreground inline-flex h-11 w-11 items-center justify-center rounded-full border transition-colors"
          >
            <SearchIcon />
          </Link>
          <details className="group relative">
            <summary
              aria-label="전체 메뉴 열기"
              className="bg-foreground text-background hover:bg-primary hover:text-primary-foreground inline-flex h-11 cursor-pointer list-none items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors [&::-webkit-details-marker]:hidden"
            >
              전체메뉴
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
                  <span className="sr-only">통합검색</span>
                  <input
                    type="search"
                    name="q"
                    placeholder="무엇을 찾으세요?"
                    className="text-foreground placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent px-3.5 text-sm outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="검색"
                    className="text-foreground hover:text-primary inline-flex w-11 shrink-0 items-center justify-center transition-colors"
                  >
                    <SearchIcon className="h-4 w-4" />
                  </button>
                </label>
              </form>
              <nav aria-label="전체 메뉴" className="mt-2 grid grid-cols-2">
                {gnbItems.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    aria-current={item.current ? 'page' : undefined}
                    className={`text-muted-foreground hover:bg-muted hover:text-foreground inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-[15px] font-medium transition-colors ${item.current ? 'text-foreground font-semibold shadow-[inset_0_-2px_0_hsl(var(--sunset-amber))]' : ''}`}
                  >
                    {item.name}
                  </Link>
                ))}
                <Link
                  href={contentsHref}
                  aria-current={
                    isUtilityCurrent('contents') ? 'page' : undefined
                  }
                  className={`text-muted-foreground hover:bg-muted hover:text-foreground inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-[15px] font-medium transition-colors ${isUtilityCurrent('contents') ? 'text-foreground font-semibold shadow-[inset_0_-2px_0_hsl(var(--sunset-amber))]' : ''}`}
                >
                  전체 콘텐츠
                </Link>
              </nav>
            </div>
          </details>
        </div>
      </div>
      {/* GNB 행: 헤어라인 사이, 데스크톱 전용 */}
      <div className="border-border hidden border-y lg:block">
        <nav aria-label="주 메뉴" className={`${SHELL} flex items-stretch`}>
          {gnbItems.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              aria-current={item.current ? 'page' : undefined}
              className={`${GNB_LINK} ${item.current ? GNB_LINK_CURRENT : ''}`}
            >
              {item.name}
            </Link>
          ))}
          <Link
            href={contentsHref}
            aria-current={isUtilityCurrent('contents') ? 'page' : undefined}
            className={`${GNB_LINK} ml-auto ${isUtilityCurrent('contents') ? GNB_LINK_CURRENT : ''}`}
          >
            전체 콘텐츠
          </Link>
        </nav>
      </div>
      <div className="border-border border-b lg:hidden" aria-hidden="true" />
    </header>
  );
}

export function SiteFooter({
  menus,
  guideMenus,
  year,
  contentsHref,
  searchHref,
}: Readonly<{
  menus: readonly SiteFooterMenu[];
  guideMenus: readonly SiteGuideMenu[];
  year: number;
  contentsHref: string;
  searchHref: string;
}>) {
  const currentSegment = useCurrentSegment();
  const isMenuCurrent = (segment: string) =>
    currentSegment !== '' && segment === currentSegment;
  return (
    <footer className="border-border bg-background shrink-0 border-t">
      <div className={`${SHELL} pt-12`}>
        <div className="grid gap-10 pb-12 sm:grid-cols-2 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Link
              href="/"
              className="flex min-h-11 items-center gap-3"
              aria-label="SUNSET CMS 홈으로 이동"
            >
              <BrandMark className="h-9 w-9" />
              <span className="text-foreground text-xl font-semibold tracking-tight">
                SUNSET CMS
              </span>
            </Link>
            <p className="text-muted-foreground mt-4 max-w-xs text-sm leading-relaxed break-keep">
              작성, 결재, 발행, 검색·AI 노출까지 콘텐츠 운영의 전 과정을 하나의
              흐름으로 관리합니다.
            </p>
          </div>
          <nav aria-label="푸터 주 메뉴">
            <h2 className={FOOTER_HEADING}>메뉴</h2>
            <ul className="border-border mt-2 border-t pt-2">
              <li>
                <Link href="/" className={FOOTER_LINK}>
                  홈
                </Link>
              </li>
              {menus.map((menu) => (
                <li key={menu.id}>
                  <Link
                    href={menu.href}
                    aria-current={
                      isMenuCurrent(menu.segment) ? 'page' : undefined
                    }
                    className={`${FOOTER_LINK} ${isMenuCurrent(menu.segment) ? 'text-foreground font-semibold' : ''}`}
                  >
                    {menu.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="푸터 바로가기">
            <h2 className={FOOTER_HEADING}>바로가기</h2>
            <ul className="border-border mt-2 border-t pt-2">
              <li>
                <Link href={contentsHref} className={FOOTER_LINK}>
                  전체 콘텐츠
                </Link>
              </li>
              <li>
                <Link href={searchHref} className={FOOTER_LINK}>
                  통합검색
                </Link>
              </li>
              <li>
                <Link href="/sitemap.xml" className={FOOTER_LINK}>
                  사이트맵
                </Link>
              </li>
            </ul>
          </nav>
          {guideMenus.length > 0 ? (
            <nav aria-label="푸터 이용 안내">
              <h2 className={FOOTER_HEADING}>이용 안내</h2>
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
          <p>게시된 콘텐츠의 저작권은 각 작성자와 운영 주체에 있습니다.</p>
        </div>
      </div>
    </footer>
  );
}
