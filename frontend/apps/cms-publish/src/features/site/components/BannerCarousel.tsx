'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  CHROME_STRINGS,
  type ChromeStrings,
  localizedHref,
  type SiteLocale,
} from '../lib/locale';
import type { PublicBanner } from '../types/site';

/**
 * 히어로 배너 캐러셀(HOME_HERO 슬롯).
 * 자동 재생은 움직임 감소 설정·호버·포커스에서 멈추고,
 * 이전/다음·인디케이터·일시정지 버튼으로 직접 조작할 수 있다.
 */
export function BannerCarousel({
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
  /** 현재 슬라이드가 화면에 실제로 보일 때 호출(노출 기록용). */
  onBannerVisible?: (banner: PublicBanner) => void;
}>) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<number | null>(null);
  const count = banners.length;

  const go = useCallback(
    (next: number) => {
      if (count === 0) return;
      setIndex(((next % count) + count) % count);
    },
    [count],
  );

  useEffect(() => {
    if (paused || count <= 1) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    timerRef.current = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % count);
    }, 6000);
    return () => {
      if (timerRef.current != null) window.clearInterval(timerRef.current);
    };
  }, [paused, count]);

  const sectionRef = useRef<HTMLElement | null>(null);
  const [inViewport, setInViewport] = useState(false);
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInViewport(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => setInViewport(entries.some((e) => e.isIntersecting)),
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [count]);
  const currentBanner = count > 0 ? banners[Math.min(index, count - 1)] : null;
  useEffect(() => {
    if (inViewport && currentBanner) {
      onBannerVisible?.(currentBanner);
    }
  }, [inViewport, currentBanner, onBannerVisible]);

  if (count === 0 || !currentBanner) return null;
  const banner = currentBanner;
  const slide = (
    <>
      {banner.imageUrl ? (
        // 배너 이미지는 author가 등록한 임의 URL이라 next/image 도메인 제한을 받지 않는다.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={banner.imageUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}
      <span
        className={`relative block px-6 py-14 sm:px-12 sm:py-20 ${
          banner.imageUrl ? 'text-white' : 'text-foreground'
        }`}
      >
        <span className="block max-w-2xl text-3xl leading-tight font-semibold tracking-tight break-keep sm:text-5xl">
          {banner.title}
        </span>
        {banner.bodyText ? (
          <span
            className={`mt-4 block max-w-xl text-base leading-relaxed break-keep whitespace-pre-line sm:text-lg ${
              banner.imageUrl ? 'text-white/80' : 'text-muted-foreground'
            }`}
          >
            {banner.bodyText}
          </span>
        ) : null}
        {banner.linkUrl ? (
          <span
            className={`mt-7 inline-flex h-12 items-center rounded-full px-7 text-[15px] font-medium ${
              banner.imageUrl
                ? 'bg-white text-[hsl(var(--sunset-ink))]'
                : 'bg-foreground text-background'
            }`}
          >
            {strings.bannerMore}
          </span>
        ) : null}
      </span>
    </>
  );
  const frameClass = `relative block overflow-hidden rounded-xl ${
    banner.imageUrl ? 'bg-[hsl(var(--sunset-ink))]' : 'bg-muted'
  }`;
  return (
    <section
      ref={sectionRef}
      aria-label={strings.heroBannerRegion}
      aria-roledescription="캐러셀"
      className="sunset-region-banner sunset-region-hero mb-10"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {banner.linkUrl ? (
        <a
          href={localizedHref(banner.linkUrl, locale)}
          target={banner.targetWindow === 'BLANK' ? '_blank' : undefined}
          rel={
            banner.targetWindow === 'BLANK' ? 'noopener noreferrer' : undefined
          }
          aria-label={banner.title || strings.bannerLink}
          onClick={() => onBannerClick?.(banner)}
          className={frameClass}
        >
          {slide}
        </a>
      ) : (
        <div className={frameClass}>{slide}</div>
      )}
      {count > 1 ? (
        <div className="mt-4 flex items-center justify-between gap-4">
          <div
            className="flex items-center gap-2"
            role="tablist"
            aria-label={strings.carouselSelect}
          >
            {banners.map((item, i) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={strings.carouselItem(i + 1, item.title)}
                onClick={() => go(i)}
                className={`h-11 px-1 transition-colors`}
              >
                <span
                  aria-hidden="true"
                  className={`block h-1 rounded-full transition-all ${
                    i === index
                      ? 'w-10 bg-[hsl(var(--sunset-amber))]'
                      : 'bg-border w-5'
                  }`}
                />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={paused ? strings.carouselPlay : strings.carouselPause}
              onClick={() => setPaused((prev) => !prev)}
              className="text-muted-foreground hover:text-foreground inline-flex h-11 min-w-11 items-center justify-center px-2 text-sm transition-colors"
            >
              {paused ? strings.play : strings.pause}
            </button>
            <button
              type="button"
              aria-label={strings.carouselPrev}
              onClick={() => go(index - 1)}
              className="text-muted-foreground hover:text-foreground inline-flex h-11 w-11 items-center justify-center text-lg transition-colors"
            >
              ‹
            </button>
            <span
              className="text-muted-foreground text-sm tabular-nums"
              aria-live="polite"
            >
              {index + 1} / {count}
            </span>
            <button
              type="button"
              aria-label={strings.carouselNext}
              onClick={() => go(index + 1)}
              className="text-muted-foreground hover:text-foreground inline-flex h-11 w-11 items-center justify-center text-lg transition-colors"
            >
              ›
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
