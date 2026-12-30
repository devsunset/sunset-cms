'use client';

import { useEffect, useMemo, useState } from 'react';

import type { NotificationInboxFilterState, NotificationInboxResponse, NotificationRecipientStatusResponse } from '@/features/inbox/notifications/types';
import { toIsoQueryParam } from '@/shared/lib/date-time';
import type { SearchResultResponse } from '@/shared/types/search-result-response';

import { apiFetchJson } from '@sunset/api-common';
import { useQuery } from '@tanstack/react-query';

function append(sp: URLSearchParams, key: string, raw: string, isDate: boolean): void {
  const t = raw.trim();
  if (t.length === 0) return;
  const v = isDate ? toIsoQueryParam(raw) : t;
  if (v.length === 0) return;
  sp.set(key, v);
}

function buildNotificationsQueryString(page: number, size: number, f: NotificationInboxFilterState): string {
  const sp = new URLSearchParams();
  sp.set('page', String(page));
  sp.set('size', String(size));
  sp.set('box', f.box);
  if (f.readStatus !== 'ALL') sp.set('readStatus', f.readStatus);
  append(sp, 'templateCode', f.templateCode, false);
  append(sp, 'counterpartyName', f.counterpartyName, false);
  append(sp, 'from', f.from, true);
  append(sp, 'to', f.to, true);
  return sp.toString();
}

export function useNotificationsList(page: number, size: number, filters: NotificationInboxFilterState, searchSeq = 0) {
  const qs = buildNotificationsQueryString(page, size, filters);
  return useQuery({
    queryKey: ['notifications-list', searchSeq, page, size, qs],
    queryFn: () => apiFetchJson<SearchResultResponse<NotificationInboxResponse>>(`/api/admin/notifications?${qs}`),
    staleTime: 0,
  });
}

const ACTIVITY_IDLE_MS = 3 * 60 * 1000;
const POLLING_INTERVAL_MS = 30 * 1000;
const ACTIVITY_TICK_MS = 15 * 1000;

export function useUnreadNotificationCount() {
  const [lastActivityAt, setLastActivityAt] = useState(() => Date.now());
  const [nowAt, setNowAt] = useState(() => Date.now());

  useEffect(() => {
    const touch = () => setLastActivityAt(Date.now());
    const events: ReadonlyArray<keyof WindowEventMap> = ['pointerdown', 'keydown', 'wheel', 'touchstart'];

    events.forEach((eventName) => {
      globalThis.addEventListener(eventName, touch, { passive: true });
    });
    document.addEventListener('visibilitychange', touch);

    return () => {
      events.forEach((eventName) => {
        globalThis.removeEventListener(eventName, touch);
      });
      document.removeEventListener('visibilitychange', touch);
    };
  }, []);

  useEffect(() => {
    const timerId = globalThis.setInterval(() => setNowAt(Date.now()), ACTIVITY_TICK_MS);
    return () => globalThis.clearInterval(timerId);
  }, []);

  const shouldPoll = useMemo(() => {
    if (typeof document === 'undefined') {
      return false;
    }
    const isRecentlyActive = nowAt - lastActivityAt <= ACTIVITY_IDLE_MS;
    return !document.hidden && isRecentlyActive;
  }, [lastActivityAt, nowAt]);

  return useQuery({
    queryKey: ['notifications-unread-count'],
    queryFn: () => apiFetchJson<number>('/api/admin/notifications/unread-count'),
    staleTime: 0,
    refetchInterval: shouldPoll ? POLLING_INTERVAL_MS : false,
    refetchOnWindowFocus: false,
  });
}

export function useSentNotificationRecipients(notificationId: number) {
  return useQuery({
    queryKey: ['sent-notification-recipients', notificationId],
    queryFn: () => apiFetchJson<NotificationRecipientStatusResponse[]>(`/api/admin/notifications/${notificationId}/recipients`),
    enabled: notificationId > 0,
    staleTime: 0,
  });
}

