'use client';

import { useEffect, useRef } from 'react';

import { beginGlobalFetch, endGlobalFetch } from '@/shared/lib/global-loading-store';

/**
 * React transition pending 상태를 전역 로딩 바와 동기화한다.
 * 서버 액션 호출 경로에서 fetch 인터셉터가 잡지 못하는 경우를 보강한다.
 */
export function useTransitionGlobalLoading(isPending: boolean): void {
  const activeRef = useRef(false);

  useEffect(() => {
    if (isPending && !activeRef.current) {
      beginGlobalFetch();
      activeRef.current = true;
      return;
    }
    if (!isPending && activeRef.current) {
      endGlobalFetch();
      activeRef.current = false;
    }
  }, [isPending]);

  useEffect(
    () => () => {
      if (activeRef.current) {
        endGlobalFetch();
        activeRef.current = false;
      }
    },
    [],
  );
}
