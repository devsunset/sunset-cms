'use client';

import { useSyncExternalStore } from 'react';

import { clientSiteLocale, DEFAULT_LOCALE, type SiteLocale } from './locale';

function subscribe(): () => void {
  return () => undefined;
}

/**
 * 클라이언트 컴포넌트 표시 언어.
 * 서버 렌더는 기본 언어로 고정하고 하이드레이션 뒤 쿠키 선택을 반영해,
 * EN 선택 상태에서 서버(ko)/클라이언트(en) 텍스트가 어긋나는
 * 하이드레이션 오류(React #418)를 막는다.
 */
export function useClientSiteLocale(): SiteLocale {
  return useSyncExternalStore(subscribe, clientSiteLocale, () => DEFAULT_LOCALE);
}
