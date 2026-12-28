'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

import {
  dismissButtonLabel,
  isPopupDismissed,
  rememberPopupDismissed,
} from '../lib/popup-dismiss';
import { fetchPublicPopups } from '../services/site-client';
import type { PublicPopup } from '../types/Site';

/**
 * 공개 팝업 모달. 현재 경로·채널(뷰포트 폭)에 맞는 팝업을 priority 순으로
 * 한 번에 하나씩 맨 앞에 띄운다. API 실패 시 아무것도 띄우지 않는다.
 * 닫기(Esc·배경 클릭·닫기 버튼)와 dismissPolicy 기반 숨김(localStorage)을 지원한다.
 */
export default function PopupModal() {
  const pathname = usePathname() ?? '/';
  const [queue, setQueue] = useState<PublicPopup[]>([]);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<Element | null>(null);

  useEffect(() => {
    let cancelled = false;
    const channel = window.matchMedia('(max-width: 768px)').matches ? 'MOBILE' : 'WEB';
    // 공개 경로는 .html 접미사가 붙을 수 있어 target_path 접두 매칭 전에 제거한다.
    const path = pathname.endsWith('.html') ? pathname.slice(0, -'.html'.length) || '/' : pathname;
    void fetchPublicPopups(channel, path).then((popups) => {
      if (cancelled) return;
      const now = new Date();
      setQueue(popups.filter((popup) => !isPopupDismissed(popup.id, window.localStorage, now)));
    });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const current = queue[0] ?? null;

  const closeCurrent = useCallback(
    (remember: boolean) => {
      if (current && remember) {
        rememberPopupDismissed(current, window.localStorage, new Date());
      }
      setQueue((prev) => prev.slice(1));
    },
    [current],
  );

  useEffect(() => {
    if (!current) return;
    previouslyFocusedRef.current = document.activeElement;
    closeButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeCurrent(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (previouslyFocusedRef.current instanceof HTMLElement) {
        previouslyFocusedRef.current.focus();
      }
    };
  }, [current, closeCurrent]);

  if (!current) {
    return null;
  }

  const dismissLabel = dismissButtonLabel(current);
  const body = (
    <>
      {current.imageUrl ? (
        // 팝업 이미지는 author가 등록한 임의 URL이라 next/image 도메인 제한을 받지 않는다.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={current.imageUrl} alt={current.title} className="h-auto w-full object-cover" />
      ) : null}
      {current.bodyText ? (
        <p className="whitespace-pre-line px-5 py-4 text-sm leading-relaxed">{current.bodyText}</p>
      ) : null}
    </>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="팝업 닫기"
        className="absolute inset-0 bg-[hsl(var(--sunset-ink)/0.62)] backdrop-blur-[2px]"
        onClick={() => closeCurrent(false)}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={current.title}
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-lg border border-border bg-card shadow-xl ring-1 ring-amber-500/20"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
          <h2 className="min-w-0 truncate text-base font-extrabold tracking-tight" title={current.title}>{current.title}</h2>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="닫기"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-lg leading-none text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            onClick={() => closeCurrent(false)}
          >
            &times;
          </button>
        </div>
        {current.linkUrl ? (
          <a
            href={current.linkUrl}
            target={current.openInNewWindow ? '_blank' : undefined}
            rel={current.openInNewWindow ? 'noopener noreferrer' : undefined}
            className="block"
          >
            {body}
          </a>
        ) : (
          body
        )}
        <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3">
          {dismissLabel ? (
            <button
              type="button"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
              onClick={() => closeCurrent(true)}
            >
              <span
                aria-hidden="true"
                className="h-4 w-4 shrink-0 rounded border border-muted-foreground/60 bg-card"
              />
              {dismissLabel}
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground shadow-md hover:brightness-110"
            onClick={() => closeCurrent(false)}
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
