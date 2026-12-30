/** 코딩 화면 표시 언어. 공개 앱이 KO/EN 버튼 선택(쿠키)으로 결정해 넘긴다. */
export type ScreenLocale = 'ko' | 'en';

/** 내부 링크는 슬러그 URL을 유지한다. 언어 접두사가 섞이면 떼어 낸다. */
export function localizedScreenHref(
  href: string,
  _locale: ScreenLocale,
): string {
  if (!href.startsWith('/') || href.startsWith('//')) return href;
  const tailIndex = href.search(/[?#]/);
  const rawPath = tailIndex >= 0 ? href.slice(0, tailIndex) : href;
  const suffix = tailIndex >= 0 ? href.slice(tailIndex) : '';
  const internal = rawPath.replace(/^\/(?:ko|en)(?=\/|$)/, '') || '/';
  return `${internal}${suffix}`;
}

export function screenText(
  locale: ScreenLocale,
  ko: string,
  en: string,
): string {
  return locale === 'en' ? en : ko;
}
