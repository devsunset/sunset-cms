import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { headers } from 'next/headers';
import Link from 'next/link';

import { getRootNodeLabel, getTopLevelModuleMenus } from '@/features/content/services/content';
import BannerSlot from '@/features/site/components/BannerSlot';
import PopupModal from '@/features/site/components/PopupModal';
import { BANNER_PLACEMENTS } from '@/features/site/types/Site';

import '../styles/globals.css';
import { withPublicPathSuffix } from '@sunset/cms-pages';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Sunset CMS',
  description: 'Sunset CMS Public Site',
  icons: {
    icon: '/icon.svg',
  },
};

type RootLayoutProps = Readonly<{
  children: React.ReactNode;
}>;

function toMenuHref(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) {
    return withPublicPathSuffix('/');
  }
  const raw = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withPublicPathSuffix(raw);
}

export default async function RootLayout({ children }: RootLayoutProps) {
  const [{ menus }, { label: rootLabel }, headerList] = await Promise.all([
    getTopLevelModuleMenus(),
    getRootNodeLabel(),
    headers(),
  ]);
  // 루트(홈) 라벨이 메뉴명과 겹치면(예: 루트명과 첫 메뉴명이 모두 '금융')
  // 같은 이름이 나란히 두 번 보이지 않게 홈 진입점은 '홈'으로 표시한다.
  // 메뉴에도 '홈'이 있어 그래도 겹치면 로고 링크가 홈 진입점을 대신하므로 생략한다.
  const menuNames = new Set(menus.map((menu) => menu.name.trim()));
  const rootLabelCollides = menuNames.has(rootLabel.trim());
  const rootDisplayLabel = rootLabelCollides ? '홈' : rootLabel;
  const showRootLink = !(rootLabelCollides && menuNames.has(rootDisplayLabel));
  const themeId = headerList.get('x-theme-id')?.trim() ?? '';
  const themeShellProps = themeId.length > 0 ? { 'data-theme': themeId } : {};

  return (
    <html lang="ko" suppressHydrationWarning className="h-full">
      <body className={`${inter.className} h-screen overflow-hidden`}>
        <div className="flex h-full flex-col">
          <header className="shrink-0 border-b border-amber-400/30 bg-[hsl(var(--sunset-ink))] text-amber-50 shadow-md">
            <div className="container mx-auto flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 sm:grid sm:h-16 sm:grid-cols-[1fr_auto_1fr] sm:py-0">
              <Link
                href="/"
                className="shrink-0 whitespace-nowrap text-xl font-extrabold tracking-tight sm:justify-self-start"
              >
                Sunset CMS
              </Link>
              <nav
                aria-label="주 메뉴"
                className="order-3 flex w-full items-center gap-5 overflow-x-auto whitespace-nowrap pb-1 sm:order-none sm:w-auto sm:justify-center sm:gap-6 sm:overflow-visible sm:pb-0"
              >
                {showRootLink ? (
                  <Link
                    href="/"
                    className="shrink-0 whitespace-nowrap break-keep text-sm font-medium hover:text-amber-300"
                  >
                    {rootDisplayLabel}
                  </Link>
                ) : null}
                {menus.map((menu) => (
                  <Link
                    key={menu.id}
                    href={toMenuHref(menu.path)}
                    className="shrink-0 whitespace-nowrap break-keep text-sm font-medium hover:text-amber-300"
                  >
                    {menu.name}
                  </Link>
                ))}
              </nav>
              <div className="ml-auto shrink-0 sm:ml-0 sm:justify-self-end">
                <Link
                  href={withPublicPathSuffix('/search')}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-amber-100 transition-colors hover:bg-white/10 hover:text-amber-300"
                  aria-label="검색"
                  title="검색"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" />
                  </svg>
                </Link>
              </div>
            </div>
          </header>
          <div
            className="subtle-scrollbar min-h-0 flex-1 overflow-y-auto bg-background"
            {...themeShellProps}
          >
            <div className="flex min-h-full flex-col">
              <main className="flex-1">
                <div className="container mx-auto px-4 py-8">
                  <BannerSlot placement={BANNER_PLACEMENTS.commonTop} />
                  {children}
                </div>
              </main>
              <PopupModal />
              <footer className="shrink-0 border-t border-border bg-card/60">
                <div className="container mx-auto flex flex-col items-center gap-2 px-4 py-5 text-center text-sm text-muted-foreground">
                  <nav aria-label="푸터 메뉴" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
                    {menus.map((menu) => (
                      <Link
                        key={menu.id}
                        href={toMenuHref(menu.path)}
                        className="whitespace-nowrap break-keep font-medium hover:text-primary"
                      >
                        {menu.name}
                      </Link>
                    ))}
                  </nav>
                  <p>&copy; {new Date().getFullYear()} Sunset. All rights reserved.</p>
                </div>
              </footer>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
