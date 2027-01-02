'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  acquireContentLock,
  type ContentLockInfo,
  forceReleaseContentLock,
  getContentLockToken,
  heartbeatContentLock,
  releaseContentLock,
  releaseContentLockBeacon,
  setContentLockToken,
} from '@/features/content/content/lib/content-lock';

/**
 * 편집 잠금 상태.
 * - acquiring: 진입 직후 획득 중
 * - owned: 이 창이 보유(저장 가능)
 * - locked-by-other: 다른 사용자가 보유(읽기 전용)
 * - lost-to-other-window: 같은 사용자의 다른 창이 가져감(수동으로 다시 획득 가능)
 * - error: 상태 확인 실패(저장은 서버가 판정하므로 막지 않되 배너로 알린다)
 */
export type ContentLockState =
  | 'acquiring'
  | 'owned'
  | 'locked-by-other'
  | 'lost-to-other-window'
  | 'error';

export type UseContentLockResult = Readonly<{
  state: ContentLockState;
  lock: ContentLockInfo | null;
  errorMessage: string | null;
  /** 이 창에서 다시 획득 시도(강제 해제 뒤·다른 창에서 가져오기). */
  reacquire: () => Promise<void>;
  /** 권한자의 강제 해제 후 곧바로 이 창이 획득한다. */
  forceReleaseAndAcquire: () => Promise<void>;
}>;

const HEARTBEAT_INTERVAL_MS = 30_000;

export function useContentLock(contentId: number, enabled: boolean): UseContentLockResult {
  const [state, setState] = useState<ContentLockState>('acquiring');
  const [lock, setLock] = useState<ContentLockInfo | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const generationRef = useRef(0);
  const tokenRef = useRef<string | null>(null);
  const stateRef = useRef<ContentLockState>('acquiring');
  stateRef.current = state;

  const applyLock = useCallback(
    (info: ContentLockInfo, generation: number) => {
      if (generation !== generationRef.current) return;
      setLock(info);
      setErrorMessage(null);
      if (info.locked && info.ownedByMe && info.lockToken != null) {
        tokenRef.current = info.lockToken;
        setContentLockToken(contentId, info.lockToken);
        setState('owned');
      } else if (info.locked && !info.ownedByMe) {
        tokenRef.current = null;
        setContentLockToken(contentId, null);
        setState('locked-by-other');
      } else if (info.locked && info.ownedByMe) {
        // 본인 잠금인데 토큰이 없다 = 다른 창이 보유 중.
        tokenRef.current = null;
        setContentLockToken(contentId, null);
        setState('lost-to-other-window');
      } else {
        tokenRef.current = null;
        setContentLockToken(contentId, null);
        setState('acquiring');
      }
    },
    [contentId],
  );

  const acquire = useCallback(async () => {
    const generation = ++generationRef.current;
    setState('acquiring');
    try {
      const info = await acquireContentLock(contentId);
      applyLock(info, generation);
    } catch (e) {
      if (generation !== generationRef.current) return;
      setState('error');
      setErrorMessage(
        e instanceof Error ? e.message : '편집 잠금 상태를 확인하지 못했습니다.',
      );
    }
  }, [applyLock, contentId]);

  const forceReleaseAndAcquire = useCallback(async () => {
    const generation = ++generationRef.current;
    try {
      await forceReleaseContentLock(contentId);
      const info = await acquireContentLock(contentId);
      applyLock(info, generation);
    } catch (e) {
      if (generation !== generationRef.current) return;
      setState('error');
      setErrorMessage(
        e instanceof Error ? e.message : '잠금을 강제 해제하지 못했습니다.',
      );
    }
  }, [applyLock, contentId]);

  useEffect(() => {
    if (!enabled || contentId <= 0) return;
    const generation = generationRef;
    void acquire();
    return () => {
      generation.current++;
      const token = tokenRef.current ?? getContentLockToken(contentId);
      tokenRef.current = null;
      if (token) {
        setContentLockToken(contentId, null);
        void releaseContentLock(contentId, token).catch(() => undefined);
      }
    };
    // acquire는 contentId 기준 안정적이다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentId, enabled]);

  useEffect(() => {
    if (!enabled || contentId <= 0) return;
    const timer = window.setInterval(() => {
      if (stateRef.current !== 'owned' || tokenRef.current == null) return;
      const generation = generationRef.current;
      const token = tokenRef.current;
      heartbeatContentLock(contentId, token)
        .then((info) => {
          if (generation !== generationRef.current) return;
          if (info.locked && info.ownedByMe && info.lockToken != null) {
            setLock(info);
            return;
          }
          if (!info.locked) {
            // 만료·강제 해제로 풀렸으면 조용히 다시 획득한다.
            void acquire();
            return;
          }
          applyLock(info, generation);
        })
        .catch(() => {
          // 일시적 네트워크 오류는 다음 하트비트에서 회복한다.
        });
    }, HEARTBEAT_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [acquire, applyLock, contentId, enabled]);

  useEffect(() => {
    if (!enabled || contentId <= 0) return;
    const onPageHide = () => {
      const token = tokenRef.current;
      if (token) {
        releaseContentLockBeacon(contentId, token);
      }
    };
    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, [contentId, enabled]);

  return {
    state,
    lock,
    errorMessage,
    reacquire: acquire,
    forceReleaseAndAcquire,
  };
}
