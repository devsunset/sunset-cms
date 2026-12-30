'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

import {
  localizedHref,
  pageStrings,
  stripLocalePrefix,
} from '../lib/locale';
import {
  dismissButtonLabel,
  isPopupDismissed,
  rememberPopupDismissed,
} from '../lib/popup-dismiss';
import { useClientSiteLocale } from '../lib/use-client-locale';
import { fetchPublicPopups } from '../services/site-client';
import type { PublicPopup } from '../types/site';

/**
 * 공개 팝업 모달. 현재 경로·채널(뷰포트 폭)에 맞는 팝업을 priority 순으로
 * 한 번에 하나씩 맨 앞에 띄운다. API 실패 시 아무것도 띄우지 않는다.
 * 닫기(Esc·배경 클릭·닫기 버튼)와 dismissPolicy 기반 숨김(localStorage)을 지원한다.
 */
export function PopupModal() {
  const pathname = usePathname() ?? '/';
  const locale = useClientSiteLocale();
  const [queue, setQueue] = useState<PublicPopup[]>([]);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<Element | null>(null);

  useEffect(() => {
    let cancelled = false;
    const channel = window.matchMedia('(max-width: 768px)').matches
      ? 'MOBILE'
      : 'WEB';
    // 공개 경로는 .html 접미사가 붙을 수 있어 target_path 접두 매칭 전에 제거한다.
    const internalPath = stripLocalePrefix(pathname);
    const path = internalPath.endsWith('.html')
      ? internalPath.slice(0, -'.html'.length) || '/'
      : internalPath;
    void fetchPublicPopups(channel, path).then((popups) => {
      if (cancelled) return;
      const now = new Date();
      setQueue(
        popups.filter(
          (popup) => !isPopupDismissed(popup.id, window.localStorage, now),
        ),
      );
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
        return;
      }
      // 포커스 트랩: Tab이 모달 밖으로 나가지 않게 순환시킨다.
      if (event.key === 'Tab') {
        const dialog = closeButtonRef.current?.closest('[role="dialog"]');
        if (!dialog) return;
        const focusables = dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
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

  const strings = pageStrings(locale);
  const dismissLabel = dismissButtonLabel(current, locale);
  const body = (
    <>
      {current.imageUrl ? (
        // 팝업 이미지는 author가 등록한 임의 URL이라 next/image 도메인 제한을 받지 않는다.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={current.imageUrl}
          alt={current.title}
          className="h-auto w-full object-cover"
        />
      ) : null}
      {current.bodyText ? (
        <p className="px-5 py-4 text-sm leading-relaxed whitespace-pre-line">
          {current.bodyText}
        </p>
      ) : null}
    </>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label={strings.popupClose}
        className="absolute inset-0 bg-[hsl(var(--sunset-ink)/0.62)] backdrop-blur-[2px]"
        onClick={() => closeCurrent(false)}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={current.title}
        className="sunset-region-popup border-border bg-card relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-xl border shadow-xl"
      >
        <div className="border-border flex items-center justify-between gap-3 border-b px-5 py-3">
          <h2
            className="text-foreground min-w-0 truncate text-base font-semibold tracking-tight"
            title={current.title}
          >
            {current.title}
            {queue.length > 1 ? (
              <span className="text-muted-foreground ml-2 text-xs font-medium tabular-nums">
                1 / {queue.length}
              </span>
            ) : null}
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label={strings.close}
            className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex h-11 w-11 shrink-0 items-center justify-center text-lg leading-none transition-colors"
            onClick={() => closeCurrent(false)}
          >
            &times;
          </button>
        </div>
        {current.linkUrl ? (
          <a
            href={localizedHref(current.linkUrl, locale)}
            target={current.openInNewWindow ? '_blank' : undefined}
            rel={current.openInNewWindow ? 'noopener noreferrer' : undefined}
            className="block"
          >
            {body}
          </a>
        ) : (
          body
        )}
        <div className="border-border flex items-center justify-between gap-3 border-t px-5 py-3">
          {dismissLabel ? (
            <button
              type="button"
              className="border-border bg-background text-foreground hover:border-foreground inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors"
              onClick={() => closeCurrent(true)}
            >
              <span
                aria-hidden="true"
                className="border-muted-foreground/60 bg-card h-4 w-4 shrink-0 rounded border"
              />
              {dismissLabel}
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            className="bg-foreground text-background hover:bg-primary hover:text-primary-foreground inline-flex h-11 shrink-0 items-center justify-center rounded-full px-5 text-sm font-medium transition-colors"
            onClick={() => closeCurrent(false)}
          >
            {strings.close}
          </button>
        </div>
      </div>
    </div>
  );
}
