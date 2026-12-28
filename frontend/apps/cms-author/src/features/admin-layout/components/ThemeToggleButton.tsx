'use client';

import { useEffect, useState } from 'react';

import { type AdminTheme,applyTheme, currentTheme } from '@/shared/lib/theme';

/** 다크/라이트 모드 토글. 선택값은 localStorage에 저장돼 새로고침 후에도 유지된다. */
export function ThemeToggleButton() {
  const [theme, setTheme] = useState<AdminTheme>('light');

  useEffect(() => {
    // 초기 스크립트가 이미 붙인 클래스를 읽어 버튼 라벨을 실제 상태와 맞춘다.
    setTheme(currentTheme());
  }, []);

  const next: AdminTheme = theme === 'dark' ? 'light' : 'dark';
  const label = next === 'dark' ? '다크 모드' : '라이트 모드';

  return (
    <button
      type="button"
      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
      aria-label={`${label}로 전환`}
      aria-pressed={theme === 'dark'}
      title={`${label}로 전환`}
      onClick={() => setTheme(applyTheme(next))}
    >
      {next === 'dark' ? (
        <svg className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
          />
        </svg>
      ) : (
        <svg className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden>
          <circle cx="12" cy="12" r="4" />
          <path
            strokeLinecap="round"
            d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"
          />
        </svg>
      )}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
