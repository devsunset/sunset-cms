'use client';


import { type ShellGroupIconKey } from '@/features/system/rbac/services/rbac';
import { IconChevronsLeft, IconChevronsRight } from '@/shared/components/ui-icons';



export type NotificationBellButtonProps = Readonly<{
  unreadCount: number;
  onClick: () => void;
}>;

export function NotificationBellButton({
  unreadCount,
  onClick,
}: NotificationBellButtonProps) {
  return (
    <button
      type="button"
      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
      aria-label={unreadCount > 0 ? `알림, 미확인 ${unreadCount}개` : '알림'}
      title={unreadCount > 0 ? `미확인 알림 ${unreadCount}개` : '알림'}
      onClick={onClick}
    >
      <span className="relative block">
        <svg
          className="h-5 w-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
        {unreadCount > 0 ? (
          <span
            className="absolute -right-1 -top-1 inline-flex min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white"
            aria-label={`미확인 알림 ${unreadCount}개`}
          >
            {unreadCount > 99 ? '99+' : String(unreadCount)}
          </span>
        ) : null}
      </span>
      <span className="hidden sm:inline">알림</span>
    </button>
  );
}

export function GroupNavIcon({ name }: Readonly<{ name: ShellGroupIconKey }>) {
  const cls = 'h-4 w-4 shrink-0 text-slate-400';
  switch (name) {
    case 'home':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={cls}
          aria-hidden
        >
          <path
            d="M3 10.5L12 3l9 7.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M5 10v10a2 2 0 0 0 2 2h4v-7h2v7h4a2 2 0 0 0 2-2V10"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'content':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={cls}
          aria-hidden
        >
          <path
            d="M4 19V5a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"
            strokeLinejoin="round"
          />
          <path d="M8 10h8" strokeLinecap="round" />
          <path d="M8 14h5" strokeLinecap="round" />
        </svg>
      );
    case 'resource':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={cls}
          aria-hidden
        >
          <path
            d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"
            strokeLinejoin="round"
          />
          <path
            d="M3.27 6.96L12 12.01l8.73-5.05"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M12 22.08V12" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'site':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={cls}
          aria-hidden
        >
          <rect
            x="3"
            y="3"
            width="18"
            height="18"
            rx="2"
            strokeLinejoin="round"
          />
          <path d="M9 3v18" strokeLinecap="round" />
          <path d="M12 8h7" strokeLinecap="round" />
          <path d="M12 12h7" strokeLinecap="round" />
          <path d="M12 16h5" strokeLinecap="round" />
        </svg>
      );
    case 'stats':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={cls}
          aria-hidden
        >
          <path d="M4 20V4" strokeLinecap="round" />
          <path d="M4 20h16" strokeLinecap="round" />
          <path d="M7 16v-5" strokeLinecap="round" />
          <path d="M12 16V8" strokeLinecap="round" />
          <path d="M17 16v-8" strokeLinecap="round" />
        </svg>
      );
    case 'system':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={cls}
          aria-hidden
        >
          <circle cx="12" cy="12" r="3" />
          <path
            d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'logs':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={cls}
          aria-hidden
        >
          <path
            d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"
            strokeLinejoin="round"
          />
          <path d="M14 2v6h6" strokeLinejoin="round" />
          <path d="M8 13h8" strokeLinecap="round" />
          <path d="M8 17h8" strokeLinecap="round" />
          <path d="M8 9h3" strokeLinecap="round" />
        </svg>
      );
    case 'inbox':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={cls}
          aria-hidden
        >
          <path d="M4 4h16v10l-3 4H7l-3-4V4z" strokeLinejoin="round" />
          <path d="M8 14h8" strokeLinecap="round" />
        </svg>
      );
    case 'default':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={cls}
          aria-hidden
        >
          <path
            d="M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-6l-2-2H5a2 2 0 0 0-2 2z"
            strokeLinejoin="round"
          />
        </svg>
      );
    default: {
      const _e: never = name;
      return _e;
    }
  }
}

/** 사이드바 토글 아이콘 (이중 꺾쇠 — 단일 chevron+막대보다 인지하기 쉬움) */
export function SidebarToggleIcon({ collapsed }: Readonly<{ collapsed: boolean }>) {
  const cls = 'h-6 w-6 stroke-[2.25]';
  return collapsed ? (
    <IconChevronsRight className={cls} />
  ) : (
    <IconChevronsLeft className={cls} />
  );
}

/** `/admin` 레이아웃: 사이드바·헤더·메인 영역. */
