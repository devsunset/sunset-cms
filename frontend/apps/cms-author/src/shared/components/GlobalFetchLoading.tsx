'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import {
  getGlobalLoadingSnapshot,
  subscribeGlobalLoading,
} from '@/shared/lib/global-loading-store';

import { cn } from '@sunset/ui';
import { type Query, useIsFetching, useIsMutating } from '@tanstack/react-query';

/**
 * 자산 목록·저장소 트리·facet 등은 화면이 자체 로딩 UI를 쓰는데, 전역 오버레이까지 겹치면
 * 초기 진입 시 레이아웃이 깨져 보이므로 전역 집계에서 제외한다.
 */
const EXCLUDED_GLOBAL_FETCH_QUERY_KEYS = new Set<string>([
  'author-assets',
  'author-assets-folders',
  'author-asset-facets',
  'author-assets-accessible-groups',
  'author-assets-trash',
  /** 통계/데이터 3개 화면은 패널 내부 스켈레톤으로 갱신하고 전역 오버레이는 띄우지 않는다. */
  'admin-stats-content',
  'admin-stats-assets',
  'admin-stats-content-usage',
  /** 알림 미확인 수 폴링 — 전역 오버레이 제외 */
  'notifications-unread-count',
]);

function shouldCountQueryTowardGlobalOverlay(query: Query): boolean {
  const head = query.queryKey[0];
  if (typeof head !== 'string') {
    return true;
  }
  return !EXCLUDED_GLOBAL_FETCH_QUERY_KEYS.has(head);
}

/** 8개 점 크기 차로 방향감을 주고, 전체를 회전시켜 GIF처럼 보이게 함 (배경 투명). */
function DotRingSpinner({ className }: Readonly<{ className?: string }>) {
  const cx = 32;
  const cy = 32;
  const orbit = 22;
  const radii = [5, 4.6, 4.2, 3.8, 3.2, 3, 3.4, 4.4];
  const dots = radii.map((r, i) => {
    const theta = Math.PI / 6 - (i * Math.PI) / 4;
    return {
      x: cx + orbit * Math.cos(theta),
      y: cy - orbit * Math.sin(theta),
      r,
    };
  });
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      {dots.map((d) => (
        <circle
          key={`${d.x.toFixed(3)}-${d.y.toFixed(3)}-${d.r}`}
          cx={d.x}
          cy={d.y}
          r={d.r}
          fill="currentColor"
        />
      ))}
    </svg>
  );
}

/**
 * 전역 로딩 표시(화면 중앙 오버레이 + 점 링 스피너).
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
  const rqFetching = useIsFetching({ predicate: shouldCountQueryTowardGlobalOverlay });
  const rqMutating = useIsMutating();
  const active = fetchTracked > 0 || rqFetching > 0 || rqMutating > 0;
  const [visible, setVisible] = useState(false);
  const shownAtRef = useRef(0);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const MIN_VISIBLE_MS = 320;
    if (active) {
      if (hideTimerRef.current != null) {
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      if (!visible) {
        shownAtRef.current = Date.now();
        setVisible(true);
      }
      return;
    }
    if (!visible) {
      return;
    }
    const elapsed = Date.now() - shownAtRef.current;
    const waitMs = Math.max(0, MIN_VISIBLE_MS - elapsed);
    hideTimerRef.current = setTimeout(() => {
      hideTimerRef.current = null;
      setVisible(false);
    }, waitMs);
  }, [active, visible]);

  useEffect(
    () => () => {
      if (hideTimerRef.current != null) {
        clearTimeout(hideTimerRef.current);
      }
    },
    [],
  );

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={visible}
      className={cn(
        'fixed inset-0 z-[200] transition-opacity duration-200',
        visible ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0',
      )}
    >
      {visible ? (
        <div
          className="flex min-h-full w-full items-center justify-center bg-black/20 p-4"
          aria-label="로딩 중"
        >
          <div className="pointer-events-none flex flex-col items-center gap-3 bg-transparent">
            <DotRingSpinner
              className={cn(
                'h-14 w-14 shrink-0 text-foreground',
                'motion-reduce:animate-none',
                'animate-[spin_0.9s_linear_infinite]',
              )}
            />
            <p className="text-center text-sm font-medium text-foreground drop-shadow-md">처리 중…</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
