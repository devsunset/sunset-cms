import { cookies, headers } from 'next/headers';

import {
  LOCALE_COOKIE,
  resolveSiteLocale,
  type SiteLocale,
} from '../lib/locale';

import 'server-only';

/**
 * 표시 언어를 결정한다(서버 컴포넌트 전용).
 * KO/EN 버튼 선택(쿠키) → Accept-Language → ko. URL은 슬러그 기반을 유지한다.
 */
export async function getSiteLocale(): Promise<SiteLocale> {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  return resolveSiteLocale(
    cookieStore.get(LOCALE_COOKIE)?.value,
    headerList.get('accept-language'),
  );
}
