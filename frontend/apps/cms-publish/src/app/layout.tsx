import type { Metadata } from 'next';
import { headers } from 'next/headers';

import {
  getRootNodeLabel,
  getTopLevelModuleMenus,
} from '@/features/content/services/content';
import { BannerSlot } from '@/features/site/components/BannerSlot';
import { PopupModal } from '@/features/site/components/PopupModal';
import { SiteFooter, SiteHeader } from '@/features/site/components/SiteChrome';
import { chromeStrings } from '@/features/site/lib/locale';
import { buildSiteMenuTree } from '@/features/site/lib/site-tree';
import { getSiteLocale } from '@/features/site/services/locale-server';
import { getSiteTree } from '@/features/site/services/site-server';
import { BANNER_PLACEMENTS } from '@/features/site/types/site';

import '../styles/globals.css';
import { withPublicPathSuffix } from '@sunset/cms-pages';

export const metadata: Metadata = {
  title: { default: 'SUNSET CMS', template: '%s | SUNSET CMS' },
  description:
    '작성부터 결재, 발행, 검색·AI 노출까지 콘텐츠 운영의 전 과정을 하나의 흐름으로 관리하는 SUNSET CMS 공개 사이트입니다.',
  icons: { icon: '/icon.svg' },
};

type RootLayoutProps = Readonly<{ children: React.ReactNode }>;

const SHELL = 'mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8';
function toMenuHref(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) return withPublicPathSuffix('/');
  return withPublicPathSuffix(
    trimmed.startsWith('/') ? trimmed : `/${trimmed}`,
  );
}

/** 경로 첫 구간(메뉴 판정 단위). '/'는 빈 문자열. */
function firstSegment(path: string): string {
  return (
    path
      .trim()
      .replace(/^\/+|\/+$/g, '')
      .split('/')[0] ?? ''
  );
}

export default async function RootLayout({ children }: RootLayoutProps) {
  const [{ menus }, { label: rootLabel }, headerList, siteTree, locale] =
    await Promise.all([
      getTopLevelModuleMenus(),
      getRootNodeLabel(),
      headers(),
      getSiteTree(),
      getSiteLocale(),
    ]);
  const strings = chromeStrings(locale);
  // 메뉴 트리가 있으면 폴더 섹션까지 포함해 GNB를 구성한다(대형 사이트 구조).
  // 트리 API가 없는 구버전 백엔드에서는 1단계 모듈 메뉴로 폴백한다.
  const menuTree = buildSiteMenuTree(siteTree, locale);
  // 루트(홈) 라벨이 메뉴명과 겹치면 같은 이름이 나란히 두 번 보이지 않게
  // 홈 진입점은 '홈'으로 표시하고, 그래도 겹치면 로고 링크가 대신한다.
  const menuNames = new Set(menus.map((menu) => menu.name.trim()));
  const rootLabelCollides = menuNames.has(rootLabel.trim());
  // 루트 노드 언어별 이름이 있으면 그 이름을, 없으면 기본 이름을 쓴다.
  const rootNode = siteTree.find((node) => node.parentId == null);
  const rootLocalizedRaw =
    rootNode?.nameI18n && Object.hasOwn(rootNode.nameI18n, locale)
      ? Reflect.get(rootNode.nameI18n, locale)
      : null;
  const rootLocalizedName =
    typeof rootLocalizedRaw === 'string' && rootLocalizedRaw.trim().length > 0
      ? rootLocalizedRaw.trim()
      : null;
  const rootDisplayLabel = rootLabelCollides
    ? strings.home
    : (rootLocalizedName ?? rootLabel);
  const showRootLink = !(rootLabelCollides && menuNames.has(rootDisplayLabel));
  const themeId = headerList.get('x-theme-id')?.trim() ?? '';
  const themeShellProps = themeId.length > 0 ? { 'data-theme': themeId } : {};
  const now = new Date();
  const year = now.getFullYear();
  const todayLabel = strings.dateLabel(now);

  // 현재 메뉴 표시는 SiteChrome(클라이언트)이 usePathname으로 판정한다.
  // 서버에서 판정하면 소프트 내비게이션 때 레이아웃이 다시 렌더되지 않아
  // 처음 연 페이지의 메뉴가 계속 선택된 것으로 남는다.
  const topMenus =
    menuTree.length > 0
      ? menuTree.map((node) => ({
          id: node.id,
          name: node.name,
          href: node.href,
          segment: firstSegment(node.path),
        }))
      : menus.map((menu) => ({
          id: String(menu.id),
          name: menu.name,
          href: toMenuHref(menu.path),
          segment: firstSegment(menu.path),
        }));
  const gnbItems = [
    ...(showRootLink
      ? [{ id: 'root', name: rootDisplayLabel, href: '/', segment: '' }]
      : []),
    ...topMenus,
  ];
  const footerMenus = topMenus;

  // 푸터 '이용 안내'는 실제 메뉴 데이터에서 시작 지점만 골라 링크한다.
  const guideLabelOf = (name: string): string => {
    if (locale === 'en') {
      if (name === '공지사항') return 'Policies and changes';
      if (name === '가이드') return 'Step-by-step guide';
      return 'Frequently asked questions';
    }
    if (name === '공지사항') return '운영 정책·변경 사항';
    if (name === '가이드') return '단계별 사용법';
    return '자주 묻는 질문';
  };
  const guideMenus = menus
    .filter((menu) => ['공지사항', '가이드', 'FAQ'].includes(menu.name.trim()))
    .map((menu) => ({
      id: String(menu.id),
      href: toMenuHref(menu.path),
      guideLabel: guideLabelOf(menu.name.trim()),
    }));

  const contentsHref = withPublicPathSuffix('/contents');
  const searchHref = withPublicPathSuffix('/search');
  const sitemapHref = withPublicPathSuffix('/sitemap');

  return (
    <html lang={locale} suppressHydrationWarning className="h-full">
      <head>
        {/* Pretendard Variable 동적 서브셋. CDN에 닿지 않으면 시스템 폰트로 폴백한다. */}
        <link
          rel="preconnect"
          href="https://cdn.jsdelivr.net"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="h-screen overflow-hidden">
        <div className="flex h-full flex-col">
          <a
            href="#main-content"
            className="focus:bg-card focus:text-card-foreground sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:shadow-lg"
          >
            {strings.skipToContent}
          </a>
          <BannerSlot placement={BANNER_PLACEMENTS.topBar} variant="bar" />
          <SiteHeader
            gnbItems={gnbItems}
            todayLabel={todayLabel}
            contentsHref={contentsHref}
            searchHref={searchHref}
            menuTree={menuTree}
            sitemapHref={sitemapHref}
            locale={locale}
          />
          <div
            className="subtle-scrollbar bg-background min-h-0 flex-1 overflow-y-auto"
            {...themeShellProps}
          >
            <div className="flex min-h-full flex-col">
              <main id="main-content" className="flex-1">
                <div className={`${SHELL} py-8 sm:py-12`}>
                  <BannerSlot placement={BANNER_PLACEMENTS.commonTop} />
                  {children}
                  <div className="mt-16">
                    <BannerSlot placement={BANNER_PLACEMENTS.commonBottom} />
                  </div>
                </div>
              </main>
              <PopupModal />
              <SiteFooter
                menus={footerMenus}
                guideMenus={guideMenus}
                year={year}
                contentsHref={contentsHref}
                searchHref={searchHref}
                menuTree={menuTree}
                sitemapHref={sitemapHref}
                locale={locale}
              />
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
