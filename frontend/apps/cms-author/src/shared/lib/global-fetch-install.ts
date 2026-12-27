'use client';

import { beginGlobalFetch, endGlobalFetch } from '@/shared/lib/global-loading-store';

const SESSION_INVALIDATED_EVENT = 'sunset:session-invalidated';

/**
 * 헤더 배지 등 **주기 폴링**으로 호출되는 BFF — 전역 fetch 카운터(상단 프로그레스)에 포함하지 않는다.
 */
function isBackgroundAdminBffPath(pathname: string): boolean {
  return (
    pathname === '/api/admin/notifications/unread-count' ||
    pathname === '/api/admin/stats/content/overview' ||
    pathname === '/api/admin/stats/assets/overview' ||
    pathname === '/api/admin/stats/content-usage/overview'
  );
}

function shouldTrackFetch(input: RequestInfo | URL): boolean {
  if (globalThis.window === undefined) {
    return false;
  }
  let urlStr: string;
  if (typeof input === 'string') {
    urlStr = input;
  } else if (input instanceof Request) {
    urlStr = input.url;
  } else {
    urlStr = input.href;
  }
  try {
    const u = new URL(urlStr, globalThis.window.location.href);
    const p = u.pathname;
    if (p.startsWith('/_next/static') || p.startsWith('/_next/image')) {
      return false;
    }
    if (isBackgroundAdminBffPath(p)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

let installed = false;
let lastSessionInvalidatedAtMs = 0;
/** 동시에 여러 fetch가 401을 반환할 때 이벤트를 한 번만 쏘기 위한 동기 락 */
let sessionInvalidationEventDispatched = false;

/**
 * 동일 탭에서 다시 로그인한 뒤 다음 세션 무효화에 대비해 락을 초기화한다.
 * (SignInForm 로그인 성공 시 호출)
 */
export function resetSessionInvalidationDispatchLock(): void {
  sessionInvalidationEventDispatched = false;
  lastSessionInvalidatedAtMs = 0;
}

function dispatchSessionInvalidatedEvent(urlStr: string): void {
  if (globalThis.window === undefined) return;
  if (sessionInvalidationEventDispatched) return;
  try {
    const u = new URL(urlStr, globalThis.window.location.href);
    if (!u.pathname.startsWith('/api/admin/')) return;
    if (globalThis.window.location.pathname.startsWith('/login')) return;
    const now = Date.now();
    if (now - lastSessionInvalidatedAtMs < 3000) return;
    lastSessionInvalidatedAtMs = now;
    sessionInvalidationEventDispatched = true;
    globalThis.window.dispatchEvent(
      new CustomEvent(SESSION_INVALIDATED_EVENT, {
        detail: { url: u.pathname, status: 401 },
      }),
    );
  } catch {
    // ignore
  }
}

/**
 * BFF(/api/admin/*)에서 인증 실패 시 401이 오면 세션 종료 플로우로 연결한다.
 * 일부 403 응답에서 body의 code가 AUTH-001~003인 경우에만 인증 만료와 동일하게 처리한다.
 * AUTH-004(접근 권한 없음)는 로그인된 사용자의 RBAC 거절이므로 여기서 다루지 않는다.
 */
async function maybeDispatchSessionInvalidated(urlStr: string, status: number, res: Response): Promise<void> {
  if (globalThis.window === undefined) return;
  if (status === 401) {
    dispatchSessionInvalidatedEvent(urlStr);
    return;
  }
  if (status !== 403) return;
  try {
    const u = new URL(urlStr, globalThis.window.location.href);
    if (!u.pathname.startsWith('/api/admin/')) return;
    if (globalThis.window.location.pathname.startsWith('/login')) return;
    const text = await res.clone().text();
    if (text.length === 0) return;
    const data = JSON.parse(text) as { code?: string };
    const code = typeof data.code === 'string' ? data.code : '';
    if (code === 'AUTH-004') return;
    if (code === 'AUTH-001' || code === 'AUTH-002' || code === 'AUTH-003') {
      dispatchSessionInvalidatedEvent(urlStr);
    }
  } catch {
    // ignore
  }
}

/**
 * 자식 컴포넌트의 useEffect보다 먼저 실행되도록, Providers에서 최상단 import로만 로드한다.
 * (useEffect 안에서만 패치하면 첫 React Query 요청이 패치 전 fetch로 나가 로딩이 안 잡힌다.)
 */
function installGlobalFetchInterceptor(): void {
  if (globalThis.window === undefined || installed) {
    return;
  }
  installed = true;
  const w = globalThis.window;
  const originalFetch = w.fetch.bind(w);
  w.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    if (!shouldTrackFetch(input)) {
      return originalFetch(input, init);
    }
    beginGlobalFetch();
    try {
      const res = await originalFetch(input, init);
      let urlStr: string;
      if (typeof input === 'string') {
        urlStr = input;
      } else if (input instanceof Request) {
        urlStr = input.url;
      } else {
        urlStr = input.href;
      }
      await maybeDispatchSessionInvalidated(urlStr, res.status, res);
      return res;
    } finally {
      endGlobalFetch();
    }
  };
}

installGlobalFetchInterceptor();
