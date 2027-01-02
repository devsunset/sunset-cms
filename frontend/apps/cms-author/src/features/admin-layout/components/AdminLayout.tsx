'use client';

import { type ReactNode, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

import { AdminHeaderUserMenu } from '@/features/admin-layout/components/AdminHeaderUserMenu';
import { AdminRouteHeading } from '@/features/admin-layout/components/AdminRouteHeading';
import { ThemeToggleButton } from '@/features/admin-layout/components/ThemeToggleButton';
import { useBranding } from '@/features/admin-layout/hooks/useBranding';
import { AdminHeadingOverrideProvider } from '@/features/admin-layout/lib/context/AdminHeadingOverrideContext';
import { SystemAdminHeaderActionsProvider } from '@/features/admin-layout/lib/context/SystemAdminHeaderActionsContext';
import { useUnreadNotificationCount } from '@/features/inbox/notifications/hooks/useNotifications';
import { useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { groupMenusForShell } from '@/features/system/rbac/services/rbac';
import { SunsetLogo, SunsetMark } from '@/shared/components/SunsetLogo';
import { IconChevronDown, IconX } from '@/shared/components/UiIcons';
import { applySavedSkin } from '@/shared/lib/skin-preference';

import { GroupNavIcon, NotificationBellButton, SidebarToggleIcon } from './AdminLayoutChrome';
import { NavIcon } from './AdminNavIcon';

import { cn } from '@sunset/ui';

type AdminLayoutProps = Readonly<{
  children: React.ReactNode;
  userLabel: string | null | undefined;
}>;

const SIDEBAR_COLLAPSED_KEY = 'cms-admin-sidebar-collapsed';

/**
 * 관리자 셸: 아이콘 레일(그룹) + 메뉴 패널(선택 그룹 항목) + 작업 영역.
 * 접으면 레일만 남는다. 앰버는 활성 인디케이터 한 곳만 쓴다.
 */
export function AdminLayout({ children, userLabel }: AdminLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, loading, error } = useRbacSession();
  const branding = useBranding();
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
  /** 태블릿(768~1023)에서는 메뉴 패널을 접어 레일만 남기고 본문을 확보한다. */
  const [belowLg, setBelowLg] = useState(false);
  const effectiveCollapsed = sidebarCollapsed || belowLg;
  /** 레일에서 선택한 그룹. null이면 현재 경로 그룹을 따른다. */
  const [selectedGroupTitle, setSelectedGroupTitle] = useState<string | null>(null);

  // 계정에 저장된 스킨을 다시 적용한다(재로그인·다른 브라우저에서도 유지).
  useEffect(() => {
    void applySavedSkin();
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023.5px)');
    const sync = () => setBelowLg(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
    setSelectedGroupTitle(null);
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

  /** 현재 경로와 일치하는 메뉴가 속한 그룹 제목. */
  const activeGroupTitle = useMemo(() => {
    if (pathname == null || navGroups == null || navGroups.length === 0) {
      return null;
    }
    const g = navGroups.find((group) =>
      group.items.some((item) => item.match(pathname)),
    );
    return g?.title ?? null;
  }, [pathname, navGroups]);

  const panelGroup = useMemo(() => {
    if (navGroups == null || navGroups.length === 0) {
      return null;
    }
    return (
      navGroups.find((g) => g.title === selectedGroupTitle) ??
      navGroups.find((g) => g.title === activeGroupTitle) ??
      navGroups[0]
    );
  }, [navGroups, selectedGroupTitle, activeGroupTitle]);

  // 펼친 그룹이 길어 현재 메뉴가 패널 스크롤 영역 아래로 밀리면 보이게 당긴다.
  useEffect(() => {
    document
      .querySelector('#admin-sidebar-nav [aria-current="page"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [pathname, panelGroup, effectiveCollapsed]);

  const menuStatus = (className: string): ReactNode => {
    if (navGroups === null) {
      return <p className={className}>메뉴를 불러오는 중…</p>;
    }
    if (navGroups.length === 0) {
      return (
        <p className={className}>
          {error ? '메뉴를 불러오지 못했습니다.' : '표시할 메뉴가 없습니다.'}
        </p>
      );
    }
    return null;
  };

  /** 메뉴 패널 항목 목록(선택 그룹). 권한 메뉴(session.menus)를 그대로 사용한다. */
  const renderPanelItems = (onNavigate?: () => void): ReactNode => {
    const status = menuStatus('px-3 py-2 text-[13px] text-muted-foreground');
    if (status != null || panelGroup == null) {
      return status;
    }
    return (
      <ul className="space-y-0.5">
        {panelGroup.items.map((item) => {
          const active = pathname != null && item.match(pathname);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex items-center gap-2.5 rounded-md px-3 py-[7px] text-[13px] transition-colors',
                  active
                    ? 'bg-accent font-medium text-foreground'
                    : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                )}
              >
                {active ? (
                  <span
                    aria-hidden
                    className="absolute inset-y-[7px] left-0 w-[3px] rounded-full bg-[hsl(var(--admin-indicator))]"
                  />
                ) : null}
                <span className={active ? 'text-foreground' : 'text-muted-foreground'}>
                  <NavIcon name={item.icon} />
                </span>
                <span className="min-w-0 truncate" title={item.label}>
                  {item.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    );
  };

  /** 모바일 드로어: 전 그룹 아코디언(현재 그룹만 펼침). */
  const renderDrawerNav = (): ReactNode => {
    const status = menuStatus('px-3 py-2 text-[13px] text-muted-foreground');
    if (status != null || navGroups == null) {
      return status;
    }
    return navGroups.map((group, gi) => {
      const expanded =
        activeGroupTitle === group.title || (activeGroupTitle == null && gi === 0);
      const firstHref = group.items[0]?.href ?? '/admin';
      return (
        <div key={group.title} className="border-t border-border pt-1 first:border-t-0 first:pt-0">
          <Link
            href={firstHref}
            onClick={() => setDrawerOpen(false)}
            title={`${group.title} — 첫 메뉴로 이동`}
            className="flex w-full items-center gap-2 rounded-md px-3 pb-1.5 pt-2 text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground hover:text-foreground"
          >
            <GroupNavIcon name={group.groupIcon} />
            <span className="min-w-0 flex-1 truncate" title={group.title}>
              {group.title}
            </span>
            <IconChevronDown
              className={cn(
                'h-4 w-4 shrink-0 transition-transform duration-200',
                expanded ? 'rotate-0' : '-rotate-90',
              )}
              aria-hidden
            />
          </Link>
          {expanded ? (
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = pathname != null && item.match(pathname);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'relative flex items-center gap-2.5 rounded-md px-3 py-[7px] text-[13px] transition-colors',
                        active
                          ? 'bg-accent font-medium text-foreground'
                          : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                      )}
                    >
                      {active ? (
                        <span
                          aria-hidden
                          className="absolute inset-y-[7px] left-0 w-[3px] rounded-full bg-[hsl(var(--admin-indicator))]"
                        />
                      ) : null}
                      <NavIcon name={item.icon} />
                      <span className="min-w-0 truncate" title={item.label}>
                        {item.label}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      );
    });
  };

  const copyrightYear = new Date().getFullYear();

  return (
    <div className="flex h-[100dvh] min-h-0 overflow-hidden bg-background">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[110] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-[13px] focus:font-medium focus:text-primary-foreground"
      >
        본문으로 바로가기
      </a>

      {/* 아이콘 레일: 그룹 전환. 접힌 상태에서도 레일은 남는다. */}
      <aside
        aria-label="관리자 그룹"
        className="hidden w-14 shrink-0 flex-col items-center bg-[hsl(var(--admin-rail))] py-3 text-[hsl(var(--admin-rail-foreground))] lg:flex"
      >
        <Link
          href="/admin"
          title={`${branding.siteName} 대시보드`}
          aria-label={`${branding.siteName} 대시보드`}
        >
          {branding.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={branding.logoUrl}
              alt=""
              className="h-9 w-9 rounded-md object-contain ring-1 ring-white/10"
            />
          ) : (
            <SunsetMark className="h-9 w-9 ring-1 ring-white/10" />
          )}
        </Link>
        <nav aria-label="관리자 메뉴 그룹" className="mt-4 flex min-h-0 flex-1 flex-col items-center gap-1 overflow-y-auto">
          {(navGroups ?? []).map((group) => {
            const isPanel = panelGroup?.title === group.title;
            const isActive = activeGroupTitle === group.title;
            return (
              <button
                key={group.title}
                type="button"
                title={group.title}
                aria-label={`${group.title} 메뉴`}
                aria-pressed={isPanel}
                onClick={() => {
                  setSelectedGroupTitle(group.title);
                  if (effectiveCollapsed) {
                    setSidebarCollapsed(false);
                  }
                }}
                className={cn(
                  'relative flex h-10 w-10 items-center justify-center rounded-md transition-colors [&_svg]:h-5 [&_svg]:w-5 [&_svg]:text-current',
                  isPanel
                    ? 'bg-white/10 text-white'
                    : 'hover:bg-white/[0.06] hover:text-white',
                )}
              >
                {isActive ? (
                  <span
                    aria-hidden
                    className="absolute left-[-9px] top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-[hsl(var(--admin-indicator))]"
                  />
                ) : null}
                <GroupNavIcon name={group.groupIcon} />
                <span className="sr-only">{group.title}</span>
              </button>
            );
          })}
        </nav>
        <button
          type="button"
          className="mt-2 hidden h-10 w-10 items-center justify-center rounded-md transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60 lg:flex"
          aria-expanded={!sidebarCollapsed}
          aria-controls="admin-sidebar-nav"
          title={sidebarCollapsed ? '메뉴 패널 펼치기' : '메뉴 패널 접기'}
          onClick={() => setSidebarCollapsed((v) => !v)}
        >
          <span className="sr-only">
            {sidebarCollapsed ? '메뉴 패널 펼치기' : '메뉴 패널 접기'}
          </span>
          <SidebarToggleIcon collapsed={sidebarCollapsed} />
        </button>
      </aside>

      {/* 메뉴 패널: 선택 그룹의 항목. */}
      {effectiveCollapsed ? null : (
        <aside
          id="admin-sidebar"
          className="hidden w-52 shrink-0 flex-col border-r border-border bg-[hsl(var(--admin-panel))] lg:flex"
        >
          <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4">
            <span className="min-w-0 truncate text-sm font-semibold tracking-tight text-foreground">
              {panelGroup?.title ?? '메뉴'}
            </span>
            <span className="min-w-0 shrink truncate text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
              {branding.siteName}
            </span>
          </div>
          <div className="pt-2" />
          <nav
            id="admin-sidebar-nav"
            aria-label="관리자 메뉴"
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3"
          >
            {renderPanelItems()}
          </nav>
          <footer className="shrink-0 border-t border-border px-4 py-3">
            <p className="text-[11px] leading-snug text-muted-foreground">
              © {copyrightYear} SUNSET.
              <span className="block">All rights reserved.</span>
            </p>
          </footer>
        </aside>
      )}

      {/* 모바일 메뉴 드로어: 같은 권한 메뉴를 오버레이로 연다. */}
      {drawerOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="관리자 메뉴"
        >
          <button
            type="button"
            className="absolute inset-0 h-full w-full bg-black/50"
            aria-label="메뉴 닫기"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col overflow-hidden border-r border-border bg-[hsl(var(--admin-panel))] shadow-xl">
            <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
              <Link
                href="/admin"
                onClick={() => setDrawerOpen(false)}
                aria-label={`${branding.siteName} 대시보드`}
                className="flex min-w-0 items-center gap-2"
              >
                {branding.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={branding.logoUrl} alt="" className="h-8 w-auto max-w-[120px] object-contain" />
                ) : (
                  <SunsetLogo subtitle="관리자 콘솔" />
                )}
                <span className="min-w-0 truncate text-sm font-semibold text-foreground">
                  {branding.siteName}
                </span>
              </Link>
              <button
                type="button"
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 text-[13px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                aria-label="메뉴 닫기"
                onClick={() => setDrawerOpen(false)}
              >
                <IconX className="h-4 w-4" />
                닫기
              </button>
            </div>
            <nav
              aria-label="관리자 메뉴"
              className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-2 py-3"
            >
              {renderDrawerNav()}
            </nav>
          </div>
        </div>
      ) : null}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="sticky top-0 z-40 flex h-12 w-full shrink-0 items-center gap-1 border-b border-border bg-card px-2 sm:px-4 md:px-5">
          <button
            type="button"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1.5 text-[13px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground lg:hidden"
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
          <Link
            href="/admin"
            aria-label={`${branding.siteName} 대시보드`}
            className="flex min-w-0 items-center gap-2 text-[13px] font-semibold tracking-[0.08em] text-foreground lg:hidden"
          >
            {branding.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={branding.logoUrl} alt="" className="h-6 w-auto max-w-[96px] object-contain" />
            ) : null}
            <span className="min-w-0 truncate">{branding.siteName}</span>
          </Link>
          <div className="ml-auto flex shrink-0 items-center gap-1">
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
          className="flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-y-auto px-4 pb-5 pt-4 outline-none md:px-6 md:pb-6 md:pt-5"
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
    </div>
  );
}
