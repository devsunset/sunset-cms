import { describe, expect, it } from 'vitest';

import type { PublicPopup } from '../types/site';
import {
  dismissButtonLabel,
  dismissExpiresAt,
  effectiveDismissPolicy,
  isPopupDismissed,
  popupDismissStorageKey,
  rememberPopupDismissed,
} from './popup-dismiss';

const base: PublicPopup = {
  id: 3,
  title: '공지',
  channel: 'ALL',
  targetPath: null,
  contentType: 'HTML',
  bodyText: '본문',
  imageUrl: null,
  linkUrl: null,
  openInNewWindow: false,
  hideForDay: true,
  dismissPolicy: 'ONE_DAY',
  dismissDays: null,
  priority: 0,
  exposeTo: null,
};

describe('popup dismiss policy', () => {
  it('ONE_DAY는 오늘 자정까지 숨긴다', () => {
    const now = new Date(2026, 11, 27, 15, 30);
    expect(dismissExpiresAt(base, now)).toBe(new Date(2026, 11, 28, 0, 0).getTime());
    expect(dismissButtonLabel(base)).toBe('오늘 하루 보지 않기');
  });

  it('DAYS는 dismissDays만큼 숨기고 범위를 벗어나면 1일로 본다', () => {
    const now = new Date(2026, 11, 27, 15, 30);
    const popup = { ...base, dismissPolicy: 'DAYS', dismissDays: 3 };
    expect(dismissExpiresAt(popup, now)).toBe(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    expect(dismissButtonLabel(popup)).toBe('3일 동안 보지 않기');
    expect(dismissExpiresAt({ ...popup, dismissDays: 99 }, now)).toBe(
      now.getTime() + 24 * 60 * 60 * 1000,
    );
  });

  it('UNTIL_END는 노출 종료일까지 숨긴다', () => {
    const now = new Date(2026, 11, 27, 15, 30);
    const popup = {
      ...base,
      dismissPolicy: 'UNTIL_END',
      exposeTo: '2027-01-31T00:00:00+09:00',
    };
    expect(dismissExpiresAt(popup, now)).toBe(Date.parse(popup.exposeTo));
    expect(dismissButtonLabel(popup)).toBe('다시 보지 않기');
  });

  it('NONE + hideForDay는 오늘 하루, 둘 다 없으면 저장하지 않는다', () => {
    const now = new Date(2026, 11, 27, 15, 30);
    expect(effectiveDismissPolicy({ dismissPolicy: 'NONE', hideForDay: true })).toBe('ONE_DAY');
    const none = { ...base, dismissPolicy: 'NONE', hideForDay: false };
    expect(dismissExpiresAt(none, now)).toBeNull();
    expect(dismissButtonLabel(none)).toBeNull();
  });

  it('localStorage 만료 전에는 숨김, 만료 후에는 다시 보인다', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };
    const now = new Date(2026, 11, 27, 15, 30);
    rememberPopupDismissed(base, storage, now);
    expect(store.has(popupDismissStorageKey(base.id))).toBe(true);
    expect(isPopupDismissed(base.id, storage, now)).toBe(true);
    expect(isPopupDismissed(base.id, storage, new Date(2026, 11, 28, 0, 1))).toBe(false);
  });
});
