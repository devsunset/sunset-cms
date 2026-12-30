import { cookies, headers } from 'next/headers';

import { isSiteLocale, LOCALE_COOKIE, resolveSiteLocale, type SiteLocale } from '../lib/locale';

import 'server-only';

/**
 * 표시 언어를 결정한다(서버 컴포넌트 전용).
 * URL 접두사(/ko·/en, proxy가 x-locale로 전달) → 쿠키 → Accept-Language → ko.
 */
export async function getSiteLocale(): Promise<SiteLocale> {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  const fromUrl = headerList.get('x-locale');
  if (isSiteLocale(fromUrl)) return fromUrl;
  return resolveSiteLocale(
    cookieStore.get(LOCALE_COOKIE)?.value,
    headerList.get('accept-language'),
  );
}
