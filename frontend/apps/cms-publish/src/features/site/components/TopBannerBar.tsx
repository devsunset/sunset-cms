'use client';

import { useEffect, useState } from 'react';

import {
  CHROME_STRINGS,
  type ChromeStrings,
  localizedHref,
  type SiteLocale,
} from '../lib/locale';
import type { PublicBanner } from '../types/site';

const DISMISS_KEY_PREFIX = 'sunset:top-banner-dismissed:';

/**
 * 상단 띠배너(TOP_BAR 슬롯). 첫 배너만 한 줄로 보여 주고,
 * 닫으면 오늘 하루 다시 띄우지 않는다(localStorage).
 */
export function TopBannerBar({
  banners,
  strings = CHROME_STRINGS.ko,
  locale = 'ko',
  onBannerClick,
  onBannerVisible,
}: Readonly<{
  banners: readonly PublicBanner[];
  strings?: ChromeStrings;
  locale?: SiteLocale;
  onBannerClick?: (banner: PublicBanner) => void;
  /** 실제로 표시될 때만 호출(오늘 닫은 배너는 노출로 세지 않는다). */
  onBannerVisible?: (banner: PublicBanner) => void;
}>) {
  const banner = banners[0] ?? null;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!banner) return;
    try {
      const raw = window.localStorage.getItem(
        `${DISMISS_KEY_PREFIX}${banner.id}`,
      );
      const today = new Date().toDateString();
      setVisible(raw !== today);
    } catch {
      setVisible(true);
    }
  }, [banner]);

  useEffect(() => {
    if (banner && visible) {
      onBannerVisible?.(banner);
    }
  }, [banner, visible, onBannerVisible]);

  if (!banner || !visible) return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(
        `${DISMISS_KEY_PREFIX}${banner.id}`,
        new Date().toDateString(),
      );
    } catch {
      // 저장 실패 시에도 이번 화면에서는 닫힌다.
    }
    setVisible(false);
  };

  const text = (
    <span className="min-w-0 truncate">
      <span className="font-semibold">{banner.title}</span>
      {banner.bodyText ? (
        <span className="text-white/70">
          {' '}
          · {banner.bodyText.split('\n')[0]}
        </span>
      ) : null}
    </span>
  );
  return (
    <div className="sunset-region-banner bg-[hsl(var(--sunset-ink))] text-white">
      <div className="mx-auto flex w-full max-w-[var(--sunset-content-width,1240px)] items-center gap-3 px-4 sm:px-6 lg:px-8">
        {banner.linkUrl ? (
          <a
            href={localizedHref(banner.linkUrl, locale)}
            target={banner.targetWindow === 'BLANK' ? '_blank' : undefined}
            rel={
              banner.targetWindow === 'BLANK'
                ? 'noopener noreferrer'
                : undefined
            }
            onClick={() => onBannerClick?.(banner)}
            className="flex min-h-11 min-w-0 flex-1 items-center justify-center text-center text-sm underline-offset-4 hover:underline"
          >
            {text}
          </a>
        ) : (
          <p className="flex min-h-11 min-w-0 flex-1 items-center justify-center text-center text-sm">
            {text}
          </p>
        )}
        <button
          type="button"
          aria-label={strings.topBannerClose}
          onClick={dismiss}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-lg text-white/70 transition-colors hover:text-white"
        >
          ×
        </button>
      </div>
    </div>
  );
}
