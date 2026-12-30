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
  size = 'default',
}: Readonly<{
  locale: SiteLocale;
  ariaLabel: string;
  /** touch: 모바일 전체 메뉴 패널용 44px 터치 타깃. */
  size?: 'default' | 'touch';
}>) {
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
