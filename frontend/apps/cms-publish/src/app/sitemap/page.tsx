import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { getTopLevelModuleMenus } from '@/features/content/services/content';
import {
  chromeStrings,
  localizedHref,
  pageStrings,
} from '@/features/site/lib/locale';
import { featureEnabled } from '@/features/site/lib/site-config';
import {
  buildSiteMenuTree,
  type SiteMenuNode,
} from '@/features/site/lib/site-tree';
import { getSiteLocale } from '@/features/site/services/locale-server';
import { getSiteConfig } from '@/features/site/services/site-config-server';
import { getSiteTree } from '@/features/site/services/site-server';

import { Breadcrumb, withPublicPathSuffix } from '@sunset/cms-pages';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '사이트맵',
  description: 'SUNSET CMS 공개 사이트의 전체 메뉴 구조입니다.',
};

function SitemapChildren({
  nodes,
}: Readonly<{ nodes: readonly SiteMenuNode[] }>) {
  if (nodes.length === 0) return null;
  return (
    <ul className="border-border mt-1 border-t pt-1">
      {nodes.map((node) => (
        <li key={node.id}>
          <Link
            href={node.href}
            className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center text-sm transition-colors"
          >
            {node.name}
          </Link>
          {node.children.length > 0 ? (
            <div className="ml-4">
              <SitemapChildren nodes={node.children} />
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** HTML 사이트맵: 메뉴 트리 전체를 한 화면에서 탐색한다. */
export default async function SitemapPage() {
  // 사이트 설정에서 사이트맵을 끄면 페이지 자체를 404로 막는다.
  const siteConfig = await getSiteConfig();
  if (!featureEnabled(siteConfig, 'SITEMAP')) {
    notFound();
  }
  const showSearch = featureEnabled(siteConfig, 'SEARCH');
  const [siteTree, { menus }, locale] = await Promise.all([
    getSiteTree(),
    getTopLevelModuleMenus(),
    getSiteLocale(),
  ]);
  const strings = chromeStrings(locale);
  const page = pageStrings(locale);
  const menuTree = buildSiteMenuTree(siteTree, locale);
  return (
    <section className="sunset-screen-sitemap w-full">
      <header>
        <Breadcrumb
          ariaLabel={page.breadcrumb}
          items={[
            { label: strings.home, href: localizedHref('/', locale) },
            { label: strings.sitemap },
          ]}
        />
        <h1 className="text-foreground mt-3 text-3xl font-semibold tracking-tight break-keep sm:text-4xl">
          {strings.sitemap}
        </h1>
        <p className="text-muted-foreground mt-3 max-w-2xl text-base leading-relaxed break-keep">
          {page.sitemapIntro}
        </p>
      </header>

      {menuTree.length > 0 ? (
        <div className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {menuTree.map((node) => (
            <section key={node.id} aria-label={node.name}>
              <h2>
                <Link
                  href={node.href}
                  className="text-foreground inline-flex min-h-11 items-center text-2xl font-semibold tracking-tight underline-offset-4 hover:underline"
                >
                  {node.name}
                </Link>
              </h2>
              <SitemapChildren nodes={node.children} />
            </section>
          ))}
        </div>
      ) : (
        <ul className="border-border mt-10 border-t">
          {menus.map((menu) => (
            <li key={menu.id} className="border-border border-b">
              <Link
                href={localizedHref(
                  withPublicPathSuffix(
                    menu.path.startsWith('/') ? menu.path : `/${menu.path}`,
                  ),
                  locale,
                )}
                className="text-foreground flex min-h-11 items-center py-3 text-xl font-semibold tracking-tight hover:underline hover:underline-offset-4"
              >
                {menu.name}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <nav
        aria-label={page.shortcutNav}
        className="border-border mt-14 flex flex-wrap gap-x-8 border-t pt-4"
      >
        <Link
          href={localizedHref(withPublicPathSuffix('/contents'), locale)}
          className="text-primary inline-flex min-h-11 items-center text-[15px] font-medium underline-offset-4 hover:underline"
        >
          {strings.allContents}
        </Link>
        {showSearch ? (
          <Link
            href={localizedHref(withPublicPathSuffix('/search'), locale)}
            className="text-primary inline-flex min-h-11 items-center text-[15px] font-medium underline-offset-4 hover:underline"
          >
            {strings.search}
          </Link>
        ) : null}
        <Link
          href="/sitemap.xml"
          className="text-primary inline-flex min-h-11 items-center text-[15px] font-medium underline-offset-4 hover:underline"
        >
          {page.xmlSitemap}
        </Link>
      </nav>
    </section>
  );
}
