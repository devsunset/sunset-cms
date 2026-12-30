'use client';

import { usePathname, useRouter } from 'next/navigation';

import {
  LOCALE_COOKIE,
  localeLabel,
  type SiteLocale,
  SUPPORTED_LOCALES,
} from '../lib/locale';

/**
 * 언어 전환(KO/EN). URL 접두사(/ko·/en)로 이동해 표시 언어를 바꾸고
 * 선택을 쿠키에도 저장한다.
 */
export function LanguageSwitcher({
  locale,
  ariaLabel,
  size = 'default',
}: Readonly<{
  locale: SiteLocale;
  ariaLabel: string;
  /** touch: 모바일 전체 메뉴 패널용 44px 터치 타깃. */
  size?: 'default' | 'touch';
}>) {
  const router = useRouter();
  const pathname = usePathname() ?? '/';
  const select = (next: SiteLocale) => {
    if (next === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    const stripped = pathname.replace(/^\/(ko|en)(?=\/|$)/, '') || '/';
    router.push(stripped === '/' ? `/${next}` : `/${next}${stripped}`);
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
          className={`inline-flex items-center text-xs font-semibold tracking-wide uppercase transition-colors ${
            size === 'touch' ? 'min-h-11 px-4' : 'min-h-9 px-2.5'
          } ${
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
