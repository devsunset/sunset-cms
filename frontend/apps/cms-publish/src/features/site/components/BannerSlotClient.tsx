'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  readVisitorContext,
  selectBannersForVisitor,
  type VisitorContext,
} from '../lib/banner-targeting';
import { chromeStrings, localizedHref, type SiteLocale } from '../lib/locale';
import type { PublicBanner } from '../types/site';
import { BannerCarousel } from './BannerCarousel';
import { TopBannerBar } from './TopBannerBar';

export type BannerSlotVariant = 'stack' | 'carousel' | 'bar';

/** 노출·클릭 기록 전송. 실패해도 화면에 영향을 주지 않는다. */
function sendBannerEvent(
  banner: PublicBanner,
  eventType: 'IMPRESSION' | 'CLICK',
  ctx: VisitorContext | null,
  locale: SiteLocale,
) {
  const body = JSON.stringify({
    eventType,
    locale,
    device: ctx?.device ?? null,
    visitorKey: ctx?.visitorKey ?? null,
  });
  try {
    const url = `/api/site/banners/${banner.id}/events`;
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.sendBeacon === 'function'
    ) {
      if (
        navigator.sendBeacon(
          url,
          new Blob([body], { type: 'application/json' }),
        )
      ) {
        return;
      }
    }
    void fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // 기록 실패는 무시한다.
  }
}

function BannerBody({ banner }: Readonly<{ banner: PublicBanner }>) {
  return (
    <>
      {banner.imageUrl ? (
        // 배너 이미지는 author가 등록한 임의 URL이라 next/image 도메인 제한을 받지 않는다.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={banner.imageUrl}
          alt={banner.title}
          className="h-auto w-full object-cover"
          loading="lazy"
        />
      ) : null}
      {banner.bodyText || !banner.imageUrl ? (
        <span className="block px-4 py-3">
          <span className="text-foreground block text-base font-semibold tracking-tight">
            {banner.title}
          </span>
          {banner.bodyText ? (
            <span className="text-muted-foreground mt-1 block text-sm whitespace-pre-line">
              {banner.bodyText}
            </span>
          ) : null}
        </span>
      ) : null}
    </>
  );
}

/**
 * 배너 슬롯 클라이언트 선택·기록.
 * 타게팅·A/B 배너가 섞인 슬롯은 방문자 조건 판정 후 노출하고(깜빡임 방지),
 * 조건 없는 슬롯은 서버 렌더 그대로 즉시 보여 준다.
 * 노출된 배너는 IMPRESSION, 클릭은 CLICK으로 기록한다(A/B 성과 집계).
 */
export function BannerSlotClient({
  banners,
  variant = 'stack',
  locale,
}: Readonly<{
  banners: readonly PublicBanner[];
  variant?: BannerSlotVariant;
  locale: SiteLocale;
}>) {
  const strings = chromeStrings(locale);
  const needsSelection = useMemo(
    () => banners.some((banner) => banner.targeting || banner.abGroup),
    [banners],
  );
  const [ctx, setCtx] = useState<VisitorContext | null>(null);
  const [selected, setSelected] = useState<readonly PublicBanner[] | null>(
    needsSelection ? null : banners,
  );
  const impressedRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const visitor = readVisitorContext();
    setCtx(visitor);
    setSelected(selectBannersForVisitor(banners, visitor));
  }, [banners]);

  // 노출은 실제로 화면에 보일 때만 기록한다. 선택된 배너 전부에 보내면
  // 캐러셀에서 아직 안 보인 배너, 오늘 닫은 띠배너, 화면 아래 배너까지
  // 노출로 집계돼 A/B CTR 분모가 왜곡된다.
  const recordImpression = useCallback(
    (banner: PublicBanner) => {
      if (!ctx || impressedRef.current.has(banner.id)) return;
      impressedRef.current.add(banner.id);
      sendBannerEvent(banner, 'IMPRESSION', ctx, locale);
    },
    [ctx, locale],
  );

  const stackRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (variant !== 'stack' || !selected || !ctx) return;
    const root = stackRef.current;
    if (!root) return;
    if (typeof IntersectionObserver === 'undefined') {
      selected.forEach(recordImpression);
      return;
    }
    const byId = new Map(selected.map((b) => [String(b.id), b]));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const banner = byId.get(
            (entry.target as HTMLElement).dataset.bannerId ?? '',
          );
          if (banner) recordImpression(banner);
        }
      },
      { threshold: 0.5 },
    );
    root
      .querySelectorAll<HTMLElement>('[data-banner-id]')
      .forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [variant, selected, ctx, recordImpression]);

  const onBannerClick = useCallback(
    (banner: PublicBanner) => sendBannerEvent(banner, 'CLICK', ctx, locale),
    [ctx, locale],
  );

  if (!selected || selected.length === 0) {
    return null;
  }
  if (variant === 'carousel') {
    return (
      <BannerCarousel
        banners={selected}
        strings={strings}
        locale={locale}
        onBannerClick={onBannerClick}
        onBannerVisible={recordImpression}
      />
    );
  }
  if (variant === 'bar') {
    return (
      <TopBannerBar
        banners={selected}
        strings={strings}
        locale={locale}
        onBannerClick={onBannerClick}
        onBannerVisible={recordImpression}
      />
    );
  }
  return (
    <section
      ref={stackRef}
      aria-label={strings.bannerRegion}
      className="sunset-region-banner mb-6 space-y-3"
    >
      {selected.map((banner) => {
        const className =
          'block overflow-hidden rounded-xl border border-border bg-card text-card-foreground';
        return banner.linkUrl ? (
          <a
            key={banner.id}
            data-banner-id={banner.id}
            href={localizedHref(banner.linkUrl, locale)}
            target={banner.targetWindow === 'BLANK' ? '_blank' : undefined}
            rel={
              banner.targetWindow === 'BLANK'
                ? 'noopener noreferrer'
                : undefined
            }
            aria-label={banner.title || strings.bannerLink}
            onClick={() => onBannerClick(banner)}
            className={`${className} hover:border-foreground/40 transition-colors`}
          >
            <BannerBody banner={banner} />
          </a>
        ) : (
          <div key={banner.id} data-banner-id={banner.id} className={className}>
            <BannerBody banner={banner} />
          </div>
        );
      })}
    </section>
  );
}
