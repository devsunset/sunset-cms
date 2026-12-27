/**
 * 브라우저 전역 fetch 인터셉터와 연동하는 in-flight 카운터.
 * React 외부(네이티브 fetch)에서도 동작하도록 모듈 스코프로 둔다.
 */
let activeCount = 0;
const listeners = new Set<() => void>();
let notifyQueued = false;

function notifyListeners(): void {
  // 렌더 중 fetch가 호출될 수 있어(Next Router prefetch 등),
  // React setState가 render phase에서 실행되지 않도록 마이크로태스크로 지연·배치한다.
  if (notifyQueued) return;
  notifyQueued = true;
  queueMicrotask(() => {
    notifyQueued = false;
    listeners.forEach((l) => {
      l();
    });
  });
}

export function subscribeGlobalLoading(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getGlobalLoadingSnapshot(): number {
  return activeCount;
}

export function beginGlobalFetch(): void {
  activeCount += 1;
  notifyListeners();
}

export function endGlobalFetch(): void {
  activeCount = Math.max(0, activeCount - 1);
  notifyListeners();
}

/** 서버 액션 등 `fetch`로 잡히지 않는 비동기 구간용(시작~종료 한 번 카운트). */
export async function runWithGlobalLoading<T>(fn: () => Promise<T>): Promise<T> {
  beginGlobalFetch();
  try {
    return await fn();
  } finally {
    endGlobalFetch();
  }
}
