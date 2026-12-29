'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import {
  getGlobalLoadingSnapshot,
  subscribeGlobalLoading,
} from '@/shared/lib/global-loading-store';

import { cn } from '@sunset/ui';
import {
  type Query,
  useIsFetching,
  useIsMutating,
} from '@tanstack/react-query';

/**
 * 자산 목록·저장소 트리·facet 등은 화면이 자체 로딩 UI를 쓰는데, 전역 표시까지 겹치면
 * 초기 진입 시 레이아웃이 깨져 보이므로 전역 집계에서 제외한다.
 */
const EXCLUDED_GLOBAL_FETCH_QUERY_KEYS = new Set<string>([
  'author-assets',
  'author-assets-folders',
  'author-asset-facets',
  'author-assets-accessible-groups',
  'author-assets-trash',
  /** 통계/데이터 3개 화면은 패널 내부 스켈레톤으로 갱신하고 전역 표시는 띄우지 않는다. */
  'admin-stats-content',
  'admin-stats-assets',
  'admin-stats-content-usage',
  /** 알림 미확인 수 폴링 — 전역 표시 제외 */
  'notifications-unread-count',
]);

function shouldCountQueryTowardGlobalOverlay(query: Query): boolean {
  const head = query.queryKey[0];
  if (typeof head !== 'string') {
    return true;
  }
  return !EXCLUDED_GLOBAL_FETCH_QUERY_KEYS.has(head);
}

/**
 * 전역 로딩 표시: 화면 상단 2px 진행 바(GitHub/Linear 방식).
 * - 중앙 오버레이로 화면을 막지 않는다. 각 화면의 스켈레톤·버튼 상태가
 *   1차 피드백이고, 이 바는 "요청이 진행 중"이라는 보조 신호다.
 * - 200ms 안에 끝나는 요청은 표시하지 않아 깜빡임을 없앤다.
 * - 모듈 초기화 시 설치된 fetch 인터셉터(global-fetch-install)
 * - React Query 진행 중 쿼리·뮤테이션(목록/검색/저장 등)
 * - 서버 액션은 runWithGlobalLoading으로 보강
 */
export function GlobalFetchLoading() {
  const fetchTracked = useSyncExternalStore(
    subscribeGlobalLoading,
    getGlobalLoadingSnapshot,
    () => 0,
  );
  const rqFetching = useIsFetching({
    predicate: shouldCountQueryTowardGlobalOverlay,
  });
  const rqMutating = useIsMutating();
  const active = fetchTracked > 0 || rqFetching > 0 || rqMutating > 0;
  const [visible, setVisible] = useState(false);
  const shownAtRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const SHOW_DELAY_MS = 200;
    const MIN_VISIBLE_MS = 300;
    if (timerRef.current != null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (active) {
      if (!visible) {
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          shownAtRef.current = Date.now();
          setVisible(true);
        }, SHOW_DELAY_MS);
      }
      return;
    }
    if (!visible) {
      return;
    }
    const elapsed = Date.now() - shownAtRef.current;
    const waitMs = Math.max(0, MIN_VISIBLE_MS - elapsed);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setVisible(false);
    }, waitMs);
  }, [active, visible]);

  useEffect(
    () => () => {
      if (timerRef.current != null) {
        clearTimeout(timerRef.current);
      }
    },
    [],
  );

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={visible}
      className="pointer-events-none fixed inset-x-0 top-0 z-[200] h-[2px]"
    >
      {visible ? (
        <>
          <span className="sr-only">처리 중…</span>
          <div
            aria-hidden
            className={cn(
              'admin-progress-bar h-full w-1/3 rounded-r-full',
              'bg-[hsl(var(--admin-indicator))]',
            )}
          />
        </>
      ) : null}
    </div>
  );
}
