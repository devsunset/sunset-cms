'use client';

import { useEffect, useRef } from 'react';

type ContentHitRecorderProps = Readonly<{
  contentId?: number | null;
}>;

/**
 * 콘텐츠 상세 화면 진입 시 조회수(히트)를 1회 기록한다.
 */
export function ContentHitRecorder({ contentId }: ContentHitRecorderProps) {
  const sentForIdRef = useRef<number | null>(null);

  useEffect(() => {
    const id = Number(contentId);
    if (!Number.isFinite(id) || id <= 0) {
      return;
    }
    if (sentForIdRef.current === id) {
      return;
    }
    sentForIdRef.current = id;

    const payload = {
      contentId: id,
      referrer:
        typeof document !== 'undefined' && document.referrer.length > 0
          ? document.referrer
          : null,
    };
    const body = JSON.stringify(payload);

    const send = () => {
      try {
        // 우선순위가 낮은 fire-and-forget 전송(화면 렌더링/상호작용에 영향 최소화)
        if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
          const blob = new Blob([body], { type: 'application/json' });
          const ok = navigator.sendBeacon('/api/content/contents/hits', blob);
          if (ok) {
            return;
          }
        }
        void fetch('/api/content/contents/hits', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          keepalive: true,
        });
      } catch {
        // 조회수 수집 실패는 사용자 렌더링/동작에 영향 주지 않는다.
      }
    };

    // requestIdleCallback + cleanup cancel 조합은 빠른 이동/재조회 시 전송 누락을 만들 수 있다.
    // 다음 틱으로만 미루고 취소하지 않아 렌더링 우선순위와 수집 안정성을 함께 보장한다.
    setTimeout(send, 0);
  }, [contentId]);

  return null;
}
