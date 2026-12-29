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
  // 아바타 이니셜: 영문 이름은 앞 두 글자, 한글 이름은 첫 글자 하나.
  // (공백으로 나눈 각 단어 첫 글자를 섞으면 "QA 최고관리자"가 "Q최"처럼 어색해진다.)
  const initials = (() => {
    const latin = /^[A-Za-z]{2,}/.exec(label);
    if (latin) {
      return latin[0].slice(0, 2).toUpperCase();
    }
    return label.slice(0, 1).toUpperCase();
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
        className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-2 py-1 text-left transition-colors hover:bg-accent sm:px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        aria-label={`${label} 계정 메뉴`}
        aria-expanded={open}
        aria-haspopup="menu"
        id="admin-header-user-trigger"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-medium text-primary-foreground">
          {initials}
        </span>
        <span className="hidden max-w-[160px] truncate text-[13px] font-medium text-foreground sm:inline" title={label}>{label}</span>
        <IconChevronDown
          className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', open ? 'rotate-180' : 'rotate-0')}
          aria-hidden
        />
      </button>
      {open ? (
        <div
          className="absolute right-0 top-[calc(100%+0.375rem)] z-50 w-56 rounded-md border border-border bg-popover p-1 shadow-md"
          role="menu"
          aria-labelledby="admin-header-user-trigger"
        >
          <div className="border-b border-border px-2.5 pb-2 pt-2">
            <p className="truncate text-[13px] font-semibold text-foreground" title={label}>
              {label}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">관리자 콘솔</p>
          </div>
          <Link
            href="/admin/system/users/me"
            role="menuitem"
            className="mt-1 flex items-center gap-2 rounded px-2.5 py-1.5 text-[13px] text-foreground transition-colors hover:bg-accent"
            onClick={() => setOpen(false)}
          >
            <svg
              className="h-4 w-4 shrink-0 text-muted-foreground"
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
            className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-[13px] text-foreground transition-colors hover:bg-accent"
            onClick={handleLogout}
          >
            <svg
              className="h-4 w-4 shrink-0 text-muted-foreground"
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
