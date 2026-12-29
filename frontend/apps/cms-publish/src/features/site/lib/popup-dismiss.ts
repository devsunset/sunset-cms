import type { PopupDismissPolicy, PublicPopup } from '../types/site';

const STORAGE_PREFIX = 'sunset:popup-dismissed:';
const DAY_MS = 24 * 60 * 60 * 1000;

export function popupDismissStorageKey(popupId: number): string {
  return `${STORAGE_PREFIX}${popupId}`;
}

/** hideForDay만 켜진 기존 데이터(policy NONE)는 오늘 하루 숨김으로 취급한다. */
export function effectiveDismissPolicy(
  popup: Pick<PublicPopup, 'dismissPolicy' | 'hideForDay'>,
): PopupDismissPolicy {
  switch (popup.dismissPolicy) {
    case 'ONE_DAY':
    case 'DAYS':
    case 'UNTIL_END':
      return popup.dismissPolicy;
    default:
      return popup.hideForDay ? 'ONE_DAY' : 'NONE';
  }
}

export function dismissButtonLabel(
  popup: Pick<PublicPopup, 'dismissPolicy' | 'hideForDay' | 'dismissDays'>,
  locale: 'ko' | 'en' = 'ko',
): string | null {
  switch (effectiveDismissPolicy(popup)) {
    case 'ONE_DAY':
      return locale === 'en' ? "Don't show today" : '오늘 하루 보지 않기';
    case 'DAYS':
      return locale === 'en'
        ? `Don't show for ${dismissDaysOf(popup)} days`
        : `${dismissDaysOf(popup)}일 동안 보지 않기`;
    case 'UNTIL_END':
      return locale === 'en' ? "Don't show again" : '다시 보지 않기';
    default:
      return null;
  }
}

function dismissDaysOf(popup: Pick<PublicPopup, 'dismissDays'>): number {
  const days = popup.dismissDays;
  return typeof days === 'number' && days >= 1 && days <= 30 ? Math.floor(days) : 1;
}

/** 숨김 만료 시각(epoch ms). NONE이면 null(저장하지 않음). */
export function dismissExpiresAt(
  popup: Pick<PublicPopup, 'dismissPolicy' | 'hideForDay' | 'dismissDays' | 'exposeTo'>,
  now: Date,
): number | null {
  switch (effectiveDismissPolicy(popup)) {
    case 'ONE_DAY': {
      const end = new Date(now);
      end.setHours(24, 0, 0, 0);
      return end.getTime();
    }
    case 'DAYS':
      return now.getTime() + dismissDaysOf(popup) * DAY_MS;
    case 'UNTIL_END': {
      const exposeTo = popup.exposeTo ? Date.parse(popup.exposeTo) : Number.NaN;
      return Number.isNaN(exposeTo) ? now.getTime() + 365 * DAY_MS : exposeTo;
    }
    default:
      return null;
  }
}

export function isPopupDismissed(
  popupId: number,
  storage: Pick<Storage, 'getItem'>,
  now: Date,
): boolean {
  try {
    const raw = storage.getItem(popupDismissStorageKey(popupId));
    if (raw == null) return false;
    const expiresAt = Number(raw);
    return Number.isFinite(expiresAt) && expiresAt > now.getTime();
  } catch {
    return false;
  }
}

export function rememberPopupDismissed(
  popup: PublicPopup,
  storage: Pick<Storage, 'setItem'>,
  now: Date,
): void {
  const expiresAt = dismissExpiresAt(popup, now);
  if (expiresAt == null) return;
  try {
    storage.setItem(popupDismissStorageKey(popup.id), String(expiresAt));
  } catch {
    // 저장 실패(프라이빗 모드 등) 시에도 닫기는 동작해야 한다.
  }
}
