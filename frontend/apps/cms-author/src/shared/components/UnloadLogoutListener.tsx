'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';

const LOGOUT_AUTHOR_URL = '/api/auth/logout-author';

/**
 * `pagehide` 시점에는 Navigation Timing 2 항목이 아직 `navigate`인 경우가 많아(F5 직전),
 * `type === 'reload'` 만으로는 새로고침을 놓친다. 그러면 탭 종료로 오인해 logout-author 가 호출되어
 * Spring 세션 + NextAuth 가 함께 지워진다. 구형 Navigation Timing(`performance.navigation.type === 1`)으로 reload를 보강한다.
 */
function isLikelyPageReload(): boolean {
  const perf = globalThis.window.performance;
  if (perf == null) {
    return false;
  }
  const nav2 = perf.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (nav2?.type === 'reload') {
    return true;
  }
  const legacy = perf as unknown as { navigation?: { type?: number } };
  return legacy.navigation?.type === 1;
}

/**
 * 미리보기 모바일 모드 등: 동일 출처 페이지가 `iframe`으로 임베드된 문서.
 * iframe이 부모에서 제거될 때 `pagehide`가 나가며, 이때 `logout-author`를 호출하면
 * Spring 세션 + NextAuth가 전역으로 정리되어 **부모 창까지 세션이 끊긴다**.
 */
function isEmbeddedFrame(): boolean {
  try {
    return globalThis.window.self !== globalThis.window.top;
  } catch {
    return true;
  }
}

/**
 * 로그아웃 버튼 없이 탭·창을 닫을 때 서버 세션을 정리한다.
 * `pagehide` + `fetch(..., keepalive: true)` 로 이탈 직전 요청을 보낸다.
 * 새로고침(F5)은 위 `isLikelyPageReload` 로 제외한다.
 */
export function UnloadLogoutListener() {
  const { status } = useSession();
  const pathname = usePathname();
  const safePathname = pathname ?? '';
  const isAuthed = status === 'authenticated';
  const isLoginRoute = safePathname === '/login' || safePathname.startsWith('/login/');

  useEffect(() => {
    if (!isAuthed || isLoginRoute) return;
    // 개발 환경에서는 새로고침/리로드 판별이 브라우저마다 흔들려(특히 devtools 열린 상태),
    // `pagehide`가 탭 종료로 오인되어 logout-author가 호출되며 세션이 끊기는 문제가 잦다.
    // 로컬 개발 UX를 위해 dev에서는 unload 기반 로그아웃을 비활성화한다.
    if (process.env.NODE_ENV !== 'production') return;

    // `window.open()`으로 열린 팝업은 닫혀도 메인(오픈윈도우) 세션이 끊기면 안 됩니다.
    // opener 접근이 정책/브라우저에 따라 예외를 던질 수 있으므로, 예외 시에는 "팝업으로 간주"해 스킵합니다.
    const isPopupWindow = () => {
      try {
        return globalThis.window.opener != null;
      } catch {
        return true;
      }
    };
    if (isPopupWindow()) return;
    if (isEmbeddedFrame()) return;

    const onPageHide = (e: PageTransitionEvent) => {
      if (e.persisted) return;
      if (isLikelyPageReload()) return;

      void fetch(LOGOUT_AUTHOR_URL, {
        method: 'POST',
        credentials: 'include',
        keepalive: true,
      });
    };

    globalThis.window.addEventListener('pagehide', onPageHide);
    return () => globalThis.window.removeEventListener('pagehide', onPageHide);
  }, [isAuthed, isLoginRoute]);

  return null;
}
