'use client';

import { useAuthorLogout } from '@/features/auth/hooks/useAuthorLogout';

import { cn } from '@sunset/ui';

type LogoutButtonProps = Readonly<{
  className?: string;
  /** 아이콘만 표시 (사이드바 축소 등) */
  compact?: boolean;
}>;

function LogoutIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-[18px] w-[18px]" aria-hidden>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 17l5-5-5-5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M21 12H9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LogoutButton({ className, compact = false }: LogoutButtonProps) {
  const logout = useAuthorLogout();

  if (compact) {
    return (
      <button
        type="button"
        title="로그아웃"
        aria-label="로그아웃"
        className={cn(
          'inline-flex w-full items-center justify-center rounded-md border border-border bg-background p-2 text-sm font-medium hover:bg-accent',
          className,
        )}
        onClick={() => void logout()}
      >
        <LogoutIcon />
      </button>
    );
  }

  return (
    <button
      type="button"
      className={cn(
        'inline-flex w-full items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-left text-sm font-medium hover:bg-accent',
        className,
      )}
      onClick={() => void logout()}
    >
      <LogoutIcon />
      로그아웃
    </button>
  );
}
