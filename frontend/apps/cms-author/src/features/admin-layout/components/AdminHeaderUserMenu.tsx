'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

import { useAuthorLogout } from '@/features/auth/hooks/useAuthorLogout';
import { IconChevronDown } from '@/shared/components/ui-icons';

import { cn } from '@sunset/ui';

type AdminHeaderUserMenuProps = Readonly<{
  userLabel: string | null | undefined;
}>;

export function AdminHeaderUserMenu({ userLabel }: AdminHeaderUserMenuProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const logout = useAuthorLogout();
  const label = userLabel?.trim() ? userLabel.trim() : '관리자';
  // 아바타 이니셜: 한 글자만 보이지 않게 이름 앞 두 글자(공백 이름은 각 단어 첫 글자).
  const initials = (() => {
    const parts = label.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0].slice(0, 1)}${parts[1].slice(0, 1)}`.toUpperCase();
    }
    return label.slice(0, 2).toUpperCase();
  })();

  const handleLogout = async () => {
    setOpen(false);
    try {
      await logout();
    } catch {
      /* useAuthorLogout 내부에서 처리 */
    }
  };

  useEffect(() => {
    if (!open) {
      return;
    }
    const onDoc = (e: MouseEvent) => {
      const el = wrapRef.current;
      if (el != null && e.target instanceof Node && !el.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-left transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 sm:px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
        aria-label={`${label} 계정 메뉴`}
        aria-expanded={open}
        aria-haspopup="menu"
        id="admin-header-user-trigger"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[11px] font-semibold text-white">
          {initials}
        </span>
        <span className="hidden max-w-[160px] truncate text-sm font-medium text-slate-800 dark:text-slate-100 sm:inline" title={label}>{label}</span>
        <IconChevronDown
          className={cn('h-4 w-4 shrink-0 text-slate-500 transition-transform', open ? 'rotate-180' : 'rotate-0')}
          aria-hidden
        />
      </button>
      {open ? (
        <div
          className="absolute right-0 top-[calc(100%+0.25rem)] z-50 min-w-[11rem] rounded-lg border border-slate-200 bg-white py-1 shadow-lg ring-1 ring-black/5"
          role="menu"
          aria-labelledby="admin-header-user-trigger"
        >
          <Link
            href="/admin/system/users/me"
            role="menuitem"
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
            onClick={() => setOpen(false)}
          >
            <svg
              className="h-4 w-4 shrink-0 text-slate-500"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden
            >
              <circle cx="12" cy="8" r="3" />
              <path d="M5 20a7 7 0 0 1 14 0" strokeLinecap="round" />
            </svg>
            내정보
          </Link>
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-slate-800 hover:bg-slate-50"
            onClick={handleLogout}
          >
            <svg
              className="h-4 w-4 shrink-0 text-slate-500"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden
            >
              <path d="M10 17l5-5-5-5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M15 12H4" strokeLinecap="round" />
              <path d="M20 19V5a2 2 0 0 0-2-2h-5" strokeLinecap="round" />
            </svg>
            로그아웃
          </button>
        </div>
      ) : null}
    </div>
  );
}
