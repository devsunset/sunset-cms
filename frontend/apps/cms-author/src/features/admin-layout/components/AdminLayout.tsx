'use client';

import { type ReactNode, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

import { AdminHeaderUserMenu } from '@/features/admin-layout/components/AdminHeaderUserMenu';
import { AdminRouteHeading } from '@/features/admin-layout/components/AdminRouteHeading';
import { ShortcutHelpDialog } from '@/features/admin-layout/components/ShortcutHelpDialog';
import { ThemeToggleButton } from '@/features/admin-layout/components/ThemeToggleButton';
import { AdminHeadingOverrideProvider } from '@/features/admin-layout/context/AdminHeadingOverrideContext';
import { SystemAdminHeaderActionsProvider } from '@/features/admin-layout/context/SystemAdminHeaderActionsContext';
import { useUnreadNotificationCount } from '@/features/notifications/hooks/useNotifications';
import { useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { groupMenusForShell } from '@/features/system/rbac/services/rbac';
import { IconChevronDown, IconX } from '@/shared/components/ui-icons';

import { GroupNavIcon, NotificationBellButton, SidebarToggleIcon } from './AdminLayoutChrome';
import { NavIcon } from './AdminNavIcon';

import { cn } from '@sunset/ui';

type AdminLayoutProps = Readonly<{
  children: React.ReactNode;
  userLabel: string | null | undefined;
}>;

const SIDEBAR_COLLAPSED_KEY = 'cms-admin-sidebar-collapsed';

export function AdminLayout({ children, userLabel }: AdminLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, loading, error } = useRbacSession();
  const unreadCountQ = useUnreadNotificationCount();
  // 백엔드는 숫자(Long)를 주지만, 객체 형태({count}/{unreadCount})로 와도 배지가 뜨게 정규화한다.
  const unreadRaw: unknown = unreadCountQ.data?.success
    ? unreadCountQ.data.data
    : 0;
  let unreadCount = 0;
  if (typeof unreadRaw === 'number') {
    unreadCount = unreadRaw;
  } else if (unreadRaw != null && typeof unreadRaw === 'object') {
    const obj = unreadRaw as { count?: unknown; unreadCount?: unknown };
    unreadCount = Number(obj.unreadCount ?? obj.count ?? 0) || 0;
  }
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [shortcutHelpOpen, setShortcutHelpOpen] = useState(false);
  /** 태블릿(768~1023)에서는 사이드바를 아이콘 모드로 접어 본문을 확보한다. */
  const [belowLg, setBelowLg] = useState(false);
  const effectiveCollapsed = sidebarCollapsed || belowLg;

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023.5px)');
    const sync = () => setBelowLg(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  // 전역 단축키: `?` 안내, `/` 현재 화면 검색 입력 포커스. 입력 중·모달 열림 중에는 동작하지 않는다.
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null;
      if (el == null) return false;
      const tag = el.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        el.isContentEditable
      );
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) {
        return;
      }
      if (e.key === '?') {
        e.preventDefault();
        setShortcutHelpOpen((v) => !v);
        return;
      }
      if (e.key === '/' && document.querySelector('dialog[open]') == null) {
        const main = document.getElementById('admin-main');
        const searchInput = main?.querySelector<HTMLInputElement>(
          'input[type="search"], input[placeholder*="검색"], input[aria-label*="검색"]',
        );
        if (searchInput != null) {
          e.preventDefault();
          searchInput.focus();
          searchInput.select();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyOverscroll = document.body.style.overscrollBehaviorY;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehaviorY = 'none';
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.overscrollBehaviorY = prevBodyOverscroll;
    };
  }, []);

  useEffect(() => {
    try {
      setSidebarCollapsed(localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1');
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, sidebarCollapsed ? '1' : '0');
    } catch {
      // ignore
    }
  }, [sidebarCollapsed]);

  const navGroups = useMemo(() => {
    if (session?.menus?.length) {
      return groupMenusForShell(session.menus);
    }
    if (loading) {
      return null;
    }
    return [];
  }, [session, loading]);

  /** 현재 경로와 일치하는 메뉴가 속한 그룹 제목(아코디언: 이 그룹만 펼침). */
  const activeGroupTitle = useMemo(() => {
    if (pathname == null || navGroups == null || navGroups.length === 0) {
      return null;
    }
    const g = navGroups.find((group) =>
      group.items.some((item) => item.match(pathname)),
    );
    return g?.title ?? null;
  }, [pathname, navGroups]);

  // 펼친 그룹이 길어 현재 메뉴가 사이드바 스크롤 영역 아래로 밀리면 보이게 당긴다.
  useEffect(() => {
    document
      .querySelector('#admin-sidebar-nav [aria-current="page"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [pathname, navGroups, effectiveCollapsed]);

  /** 사이드바/드로어 공용 메뉴 렌더. 권한 메뉴(session.menus)를 그대로 사용한다. */
  const renderSidebarNav = (
    collapsed: boolean,
    idPrefix: string,
    onNavigate?: () => void,
  ): ReactNode => {
    if (navGroups === null) {
      return (
        <p
          className={`text-sm text-slate-500 ${collapsed ? 'sr-only' : 'px-2'}`}
        >
          메뉴를 불러오는 중…
        </p>
      );
    }
    if (navGroups.length === 0) {
      return (
        <p
          className={`text-sm text-slate-500 ${collapsed ? 'sr-only' : 'px-2'}`}
        >
          {error ? '메뉴를 불러오지 못했습니다.' : '표시할 메뉴가 없습니다.'}
        </p>
      );
    }
    return navGroups.map((group, gi) => {
      const panelId = `${idPrefix}-nav-group-${gi}`;
      const firstItem = group.items[0];
      const firstHref = firstItem?.href ?? '/admin';
      const expanded =
        collapsed ||
        activeGroupTitle === group.title ||
        (activeGroupTitle == null && gi === 0);
      const linkItems = group.items.map((item) => {
        const active = pathname != null && item.match(pathname);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              title={collapsed ? item.label : undefined}
              className={`flex items-center rounded-lg text-sm font-medium transition-colors ${
                collapsed ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-3 py-2.5'
              } ${
                active
                  ? 'bg-blue-600/30 text-white shadow-md ring-1 ring-blue-400/50'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <NavIcon name={item.icon} />
              {collapsed ? (
                <span className="sr-only">{item.label}</span>
              ) : (
                <span className="min-w-0 truncate" title={item.label}>{item.label}</span>
              )}
            </Link>
          </li>
        );
      });
      return (
        <div key={group.title} className="space-y-1">
          {collapsed ? (
            <ul className="space-y-0.5">{linkItems}</ul>
          ) : (
            <>
              <Link
                href={firstHref}
                onClick={onNavigate}
                aria-controls={panelId}
                title={`${group.title} — 첫 메뉴로 이동`}
                className={cn(
                  'flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wide transition-colors',
                  pathname != null && firstItem?.match(pathname)
                    ? 'bg-blue-600/15 text-slate-100 ring-1 ring-blue-500/25'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200',
                )}
              >
                <GroupNavIcon name={group.groupIcon} />
                <span className="min-w-0 flex-1 truncate" title={group.title}>{group.title}</span>
                <IconChevronDown
                  className={cn(
                    'h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200',
                    expanded ? 'rotate-0' : '-rotate-90',
                  )}
                  aria-hidden
                />
              </Link>
              <ul
                id={panelId}
                className={cn('space-y-0.5', !expanded && 'hidden')}
              >
                {linkItems}
              </ul>
            </>
          )}
        </div>
      );
    });
  };

  const copyrightYear = new Date().getFullYear();

  const sidebarFooter = (collapsed: boolean) => (
    <footer
      className={cn(
        'shrink-0 border-t border-slate-700/80',
        collapsed ? 'px-2 py-3' : 'px-3 pb-4 pt-3',
      )}
    >
      {collapsed ? (
        <p
          className="text-center text-[10px] font-medium text-slate-400"
          title={`© ${copyrightYear} SUNSET. All rights reserved.`}
        >
          ©
        </p>
      ) : (
        <p className="text-[10px] leading-snug text-slate-400">
          © {copyrightYear} SUNSET.
          <span className="mt-0.5 block">All rights reserved.</span>
        </p>
      )}
    </footer>
  );

  return (
    <div className="flex h-[100dvh] min-h-0 overflow-hidden bg-background dark:bg-slate-950">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[110] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg"
      >
        본문으로 바로가기
      </a>
      <aside
        id="admin-sidebar"
        className={`hidden min-h-0 shrink-0 flex-col overflow-hidden border-r border-slate-800/80 bg-[hsl(var(--sunset-ink))] text-slate-200 shadow-[inset_-1px_0_0_hsl(var(--sunset-amber)/0.25)] transition-[width] duration-200 ease-in-out md:flex ${
          effectiveCollapsed ? 'w-[4.5rem]' : 'w-64'
        }`}
      >
        <div
          className={`flex shrink-0 items-start gap-2 border-b border-slate-700/80 py-4 ${
            effectiveCollapsed
              ? 'flex-col items-center px-2'
              : 'justify-between px-4'
          }`}
        >
          {effectiveCollapsed ? null : (
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold tracking-wider text-white">
                SUNSET
              </p>
              <div className="mt-0.5 flex items-center gap-2">
                <p className="text-lg font-semibold leading-tight text-white">
                  CMS
                </p>
                <span className="inline-block rounded-md bg-slate-700/80 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                  v1.0
                </span>
              </div>
            </div>
          )}
          <button
            type="button"
            className={`hidden shrink-0 rounded-lg border border-slate-500/55 bg-slate-800/95 p-2 text-slate-100 shadow-sm ring-1 ring-white/5 transition-colors hover:border-slate-400 hover:bg-slate-700 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 lg:block ${
              effectiveCollapsed ? 'mx-auto' : ''
            }`}
            aria-expanded={!sidebarCollapsed}
            aria-controls="admin-sidebar-nav"
            title={sidebarCollapsed ? '사이드바 펼치기' : '사이드바 접기'}
            onClick={() => setSidebarCollapsed((v) => !v)}
          >
            <span className="sr-only">
              {sidebarCollapsed ? '사이드바 펼치기' : '사이드바 접기'}
            </span>
            <SidebarToggleIcon collapsed={sidebarCollapsed} />
          </button>
        </div>

        <nav
          id="admin-sidebar-nav"
          aria-label="관리자 메뉴"
          className={cn(
            // 스크롤바를 숨기면 하단 메뉴가 잘린 것처럼 보이므로 얇은 스크롤바를 그대로 둔다.
            'min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain py-4',
            effectiveCollapsed ? 'px-2' : 'px-3',
          )}
        >
          {renderSidebarNav(effectiveCollapsed, 'admin-sidebar')}
        </nav>

        {sidebarFooter(effectiveCollapsed)}
      </aside>

      {/* 모바일·태블릿 메뉴 드로어: 사이드바와 같은 권한 메뉴를 오버레이로 연다. */}
      {drawerOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="관리자 메뉴"
        >
          <button
            type="button"
            className="absolute inset-0 h-full w-full bg-slate-950/60"
            aria-label="메뉴 닫기"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col overflow-hidden bg-[hsl(var(--sunset-ink))] text-slate-200 shadow-2xl shadow-[inset_-1px_0_0_hsl(var(--sunset-amber)/0.25)]">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-700/80 px-4 py-4">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-wider text-white">
                  SUNSET
                </p>
                <p className="text-lg font-semibold leading-tight text-white">
                  CMS 메뉴
                </p>
              </div>
              <button
                type="button"
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-500/55 bg-slate-800/95 px-2 py-1.5 text-sm font-medium text-slate-100 hover:bg-slate-700 hover:text-white"
                aria-label="메뉴 닫기"
                onClick={() => setDrawerOpen(false)}
              >
                <IconX className="h-4 w-4" />
                닫기
              </button>
            </div>
            <nav
              aria-label="관리자 메뉴"
              className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-3 py-4"
            >
              {renderSidebarNav(false, 'admin-drawer', () =>
                setDrawerOpen(false),
              )}
            </nav>
            {sidebarFooter(false)}
          </div>
        </div>
      ) : null}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="sticky top-0 z-40 flex h-14 w-full shrink-0 items-center gap-1 border-b border-slate-200/80 bg-white px-2 shadow-sm dark:border-slate-800 dark:bg-slate-900/95 sm:px-4 md:px-6">
          <button
            type="button"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white lg:hidden"
            aria-label="메뉴 열기"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
          >
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden
            >
              <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
            메뉴
          </button>
          <p className="min-w-0 truncate text-sm font-semibold text-slate-800 dark:text-slate-100 lg:hidden">
            SUNSET CMS
          </p>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <button
              type="button"
              className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white sm:inline-flex"
              aria-label="키보드 단축키 안내 열기"
              title="키보드 단축키 (?)"
              onClick={() => setShortcutHelpOpen(true)}
            >
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden
              >
                <rect x="2" y="6" width="20" height="12" rx="2" />
                <path
                  strokeLinecap="round"
                  d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"
                />
              </svg>
              <span className="hidden lg:inline">단축키</span>
            </button>
            <ThemeToggleButton />
            <NotificationBellButton
              unreadCount={unreadCount}
              onClick={() => router.push('/admin/notifications')}
            />
            <AdminHeaderUserMenu userLabel={userLabel} />
          </div>
        </header>

        <main
          id="admin-main"
          tabIndex={-1}
          className="flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-y-auto px-4 pb-4 pt-2 outline-none md:px-8 md:pb-8 md:pt-3"
        >
          <SystemAdminHeaderActionsProvider>
            <AdminHeadingOverrideProvider>
              <div className="flex min-h-0 flex-1 flex-col">
                <AdminRouteHeading
                  session={session}
                  loading={loading}
                  error={error}
                />
                <div className="flex min-h-0 flex-1 flex-col">{children}</div>
              </div>
            </AdminHeadingOverrideProvider>
          </SystemAdminHeaderActionsProvider>
        </main>
      </div>
      <ShortcutHelpDialog
        open={shortcutHelpOpen}
        onClose={() => setShortcutHelpOpen(false)}
      />
    </div>
  );
}
