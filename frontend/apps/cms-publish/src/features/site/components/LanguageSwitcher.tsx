'use client';

import {
  languageSwitchHref,
  LOCALE_COOKIE,
  localeLabel,
  type SiteLocale,
  SUPPORTED_LOCALES,
} from '../lib/locale';

/**
 * 언어 전환(KO/EN). 슬러그 URL은 그대로 두고 선택을 쿠키에 저장한 뒤
 * 전체 문서를 다시 불러온다. 루트 레이아웃(헤더·푸터·html lang)은 소프트
 * 내비게이션에서 다시 렌더되지 않으므로 전체 문서 이동으로 전환한다.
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
  const select = (next: SiteLocale) => {
    if (next === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    window.location.assign(
      languageSwitchHref(
        window.location.pathname,
        window.location.search,
        window.location.hash,
        next,
      ),
    );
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
