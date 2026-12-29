'use client';

import { useRouter } from 'next/navigation';

import {
  LOCALE_COOKIE,
  localeLabel,
  type SiteLocale,
  SUPPORTED_LOCALES,
} from '../lib/locale';

/**
 * 언어 전환(KO/EN). 선택을 쿠키에 저장하고 서버 컴포넌트를 다시 렌더해
 * 메뉴·배너·크롬 문구가 선택 언어로 바뀐다.
 */
export function LanguageSwitcher({
  locale,
  ariaLabel,
}: Readonly<{ locale: SiteLocale; ariaLabel: string }>) {
  const router = useRouter();
  const select = (next: SiteLocale) => {
    if (next === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    router.refresh();
  };
  return (
    <span
      role="group"
      aria-label={ariaLabel}
      className="border-border inline-flex shrink-0 items-center overflow-hidden rounded-full border"
    >
      {SUPPORTED_LOCALES.map((code) => (
        <button
          key={code}
          type="button"
          aria-pressed={code === locale}
          aria-label={localeLabel(code)}
          onClick={() => select(code)}
          className={`inline-flex min-h-9 items-center px-2.5 text-xs font-semibold tracking-wide uppercase transition-colors ${
            code === locale
              ? 'bg-foreground text-background'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {code}
        </button>
      ))}
    </span>
  );
}
