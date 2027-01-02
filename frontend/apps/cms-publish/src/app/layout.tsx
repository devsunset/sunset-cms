import type { Metadata } from 'next';
import { headers } from 'next/headers';

import {
  getRootNodeLabel,
  getTopLevelModuleMenus,
} from '@/features/content/services/content';
import { BannerSlot } from '@/features/site/components/BannerSlot';
import { ConsentBanner } from '@/features/site/components/ConsentBanner';
import {
  CSS_THEME_LINK_ID,
  CssThemeLinkSync,
} from '@/features/site/components/CssThemeLinkSync';
import { PopupModal } from '@/features/site/components/PopupModal';
import { SiteFooter, SiteHeader } from '@/features/site/components/SiteChrome';
import { resolveBranding } from '@/features/site/lib/branding';
import { chromeStrings, localizedHref } from '@/features/site/lib/locale';
import { featureEnabled, mergeBranding } from '@/features/site/lib/site-config';
import { buildSiteMenuTree } from '@/features/site/lib/site-tree';
import { resolveCssThemeUrlForPath } from '@/features/site/services/css-theme-server';
import { getSiteLocale } from '@/features/site/services/locale-server';
import { getSiteConfig } from '@/features/site/services/site-config-server';
import { getSiteTree } from '@/features/site/services/site-server';
import { BANNER_PLACEMENTS } from '@/features/site/types/site';

import '../styles/globals.css';
import { withPublicPathSuffix } from '@sunset/cms-pages';

const envBranding = resolveBranding();

/** 관리자 브랜딩 메뉴에서 저장한 이름·파비콘이 제목과 탭 아이콘에 반영된다. */
export async function generateMetadata(): Promise<Metadata> {
  const branding = mergeBranding(envBranding, await getSiteConfig());
  return {
    title: { default: branding.name, template: `%s | ${branding.name}` },
    description:
      '작성부터 결재, 발행, 검색·AI 노출까지 콘텐츠 운영의 전 과정을 하나의 흐름으로 관리하는 공개 사이트입니다.',
    icons: {
      icon: branding.faviconUrl,
      shortcut: branding.faviconUrl,
      apple: '/apple-touch-icon.png',
    },
  };
}

type RootLayoutProps = Readonly<{ children: React.ReactNode }>;

const SHELL =
  'mx-auto w-full max-w-[var(--sunset-content-width,1240px)] px-4 sm:px-6 lg:px-8';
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
  const [{ menus }, { label: rootLabel }, siteTree, locale, headerList, siteConfig] =
    await Promise.all([
      getTopLevelModuleMenus(),
      getRootNodeLabel(),
      getSiteTree(),
      getSiteLocale(),
      headers(),
      getSiteConfig(),
    ]);
  // 관리자 브랜딩·사이트 설정 토글이 공개 화면에 반영된다(최대 5초 캐시).
  const branding = mergeBranding(envBranding, siteConfig);
  const showSearch = featureEnabled(siteConfig, 'SEARCH');
  const showBanner = featureEnabled(siteConfig, 'BANNER');
  const showPopup = featureEnabled(siteConfig, 'POPUP');
  const showSitemap = featureEnabled(siteConfig, 'SITEMAP');
  const consent = siteConfig?.consent;
  const privacyHref = consent?.policyPublished
    ? localizedHref(withPublicPathSuffix('/privacy'), locale)
    : null;
  // 적용 CSS 테마(게시물 > 메뉴 > 메인 > 전체)를 해석해 링크로 삽입한다.
  // 실패하면 null이라 기본 디자인으로 렌더되고, 소프트 내비게이션에서는
  // CssThemeLinkSync가 경로마다 다시 해석한다.
  const cssThemeUrl = await resolveCssThemeUrlForPath(
    headerList.get('x-pathname') ?? '/',
    siteTree,
  );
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
  const now = new Date();
  const year = now.getFullYear();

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
          href: localizedHref(toMenuHref(menu.path), locale),
          segment: firstSegment(menu.path),
        }));
  const gnbItems = [
    ...(showRootLink
      ? [
          {
            id: 'root',
            name: rootDisplayLabel,
            href: localizedHref('/', locale),
            segment: '',
          },
        ]
      : []),
    ...topMenus,
  ];
  const contentsHref = localizedHref(withPublicPathSuffix('/contents'), locale);
  const searchHref = localizedHref(withPublicPathSuffix('/search'), locale);
  const sitemapHref = localizedHref(withPublicPathSuffix('/sitemap'), locale);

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
        {cssThemeUrl ? (
          <link id={CSS_THEME_LINK_ID} rel="stylesheet" href={cssThemeUrl} />
        ) : null}
      </head>
      <body className="h-screen overflow-hidden">
        <div
          className="flex h-full flex-col"
          style={
            branding.primaryColor
              ? ({ '--brand-primary': branding.primaryColor } as React.CSSProperties)
              : undefined
          }
        >
          <a
            href="#main-content"
            className="focus:bg-card focus:text-card-foreground sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:shadow-lg"
          >
            {strings.skipToContent}
          </a>
          {showBanner ? (
            <BannerSlot placement={BANNER_PLACEMENTS.topBar} variant="bar" />
          ) : null}
          <SiteHeader
            branding={branding}
            gnbItems={gnbItems}
            contentsHref={contentsHref}
            searchHref={searchHref}
            menuTree={menuTree}
            sitemapHref={sitemapHref}
            locale={locale}
            showSearch={showSearch}
            showSitemap={showSitemap}
          />
          <div className="subtle-scrollbar bg-background min-h-0 flex-1 overflow-y-auto">
            <div className="flex min-h-full flex-col">
              <main id="main-content" className="sunset-region-main flex-1">
                <div className={`${SHELL} pt-6 pb-8 sm:pt-8 sm:pb-12`}>
                  {showBanner ? (
                    <BannerSlot placement={BANNER_PLACEMENTS.commonTop} />
                  ) : null}
                  {children}
                  {showBanner ? (
                    <div className="mt-16">
                      <BannerSlot placement={BANNER_PLACEMENTS.commonBottom} />
                    </div>
                  ) : null}
                </div>
              </main>
              {showPopup ? <PopupModal /> : null}
              {consent?.bannerEnabled && privacyHref ? (
                <ConsentBanner
                  policyVersion={consent.policyVersion}
                  bannerMessage={consent.bannerMessage}
                  privacyHref={privacyHref}
                  locale={locale}
                />
              ) : null}
              <CssThemeLinkSync initialCssUrl={cssThemeUrl} />
              <SiteFooter
                branding={branding}
                year={year}
                contentsHref={contentsHref}
                searchHref={searchHref}
                sitemapHref={sitemapHref}
                locale={locale}
                showSearch={showSearch}
                showSitemap={showSitemap}
                privacyHref={privacyHref}
                showConsentWithdraw={privacyHref != null}
              />
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
