import Link from 'next/link';

import type {
  BindingFeature,
  BindingLink,
  BindingStat,
} from '../../../lib/binding-params';
import {
  localizedScreenHref,
  type ScreenLocale,
  screenText,
} from '../../../lib/locale';
import { withPublicPathSuffix } from '../../../lib/public-path-suffix';

/**
 * 코딩 구성 페이지(홈·랜딩·섹션 허브) 공용 섹션.
 * 흰 배경 + 잉크 + 앰버 1색, 헤어라인과 큰 타이포로 위계를 만든다.
 * 게시물 본문 블록(cms-blocks)과 달리 개발자가 구성하는 영역이다.
 */

export const KICKER =
  'text-xs font-semibold uppercase tracking-[0.14em] text-primary';

export function codedHref(href: string, locale: ScreenLocale = 'ko'): string {
  return href.startsWith('/')
    ? localizedScreenHref(withPublicPathSuffix(href), locale)
    : href;
}

export function PageHero({
  eyebrow,
  title,
  description,
  imageUrl,
  ctaLabel,
  ctaHref,
  secondaryLabel,
  secondaryHref,
  locale = 'ko',
}: Readonly<{
  eyebrow?: string;
  title: string;
  description?: string;
  imageUrl?: string;
  ctaLabel?: string;
  ctaHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  locale?: ScreenLocale;
}>) {
  const hasCta = Boolean(ctaLabel && ctaHref);
  const hasSecondary = Boolean(secondaryLabel && secondaryHref);
  return (
    <section className="sunset-region-hero pt-4 sm:pt-10">
      <div
        className={
          imageUrl
            ? 'grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16'
            : ''
        }
      >
        <div className="min-w-0">
          {eyebrow ? <p className={KICKER}>{eyebrow}</p> : null}
          <h1 className="text-foreground mt-4 text-4xl leading-[1.08] font-semibold tracking-tight break-keep sm:text-6xl">
            {title}
          </h1>
          {description ? (
            <p className="text-muted-foreground mt-5 max-w-2xl text-base leading-relaxed break-keep sm:text-lg">
              {description}
            </p>
          ) : null}
          {hasCta || hasSecondary ? (
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              {hasCta ? (
                <Link
                  href={codedHref(ctaHref ?? '/', locale)}
                  className="bg-foreground text-background hover:bg-primary hover:text-primary-foreground inline-flex h-12 items-center justify-center rounded-full px-7 text-[15px] font-medium transition-colors"
                >
                  {ctaLabel}
                </Link>
              ) : null}
              {hasSecondary ? (
                <Link
                  href={codedHref(secondaryHref ?? '/', locale)}
                  className="text-foreground hover:text-primary inline-flex min-h-11 items-center text-[15px] font-medium underline underline-offset-4 transition-colors"
                >
                  {secondaryLabel}
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>
        {imageUrl ? (
          // 운영자 지정 이미지라 next/image 도메인 제한을 받지 않는다.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt=""
            className="aspect-[16/10] w-full rounded-xl object-cover"
          />
        ) : null}
      </div>
    </section>
  );
}

export function SectionHeader({
  title,
  description,
  href,
  linkLabel,
  locale = 'ko',
}: Readonly<{
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
  locale?: ScreenLocale;
}>) {
  return (
    <div className="sunset-region-section-header border-border mb-2 flex items-end justify-between gap-4 border-b pb-5">
      <div className="min-w-0">
        <h2 className="text-foreground text-3xl font-semibold tracking-tight break-keep sm:text-4xl">
          {title}
        </h2>
        {description ? (
          <p className="text-muted-foreground mt-2 text-sm break-keep sm:text-base">
            {description}
          </p>
        ) : null}
      </div>
      {href && linkLabel ? (
        <Link
          href={codedHref(href, locale)}
          className="text-primary inline-flex min-h-11 shrink-0 items-center text-sm font-medium underline-offset-4 hover:underline"
        >
          {linkLabel}
        </Link>
      ) : null}
    </div>
  );
}

export function FeatureGrid({
  features,
  locale = 'ko',
}: Readonly<{ features: readonly BindingFeature[]; locale?: ScreenLocale }>) {
  if (features.length === 0) return null;
  return (
    <div className="sunset-region-features grid gap-x-8 gap-y-10 pt-8 sm:grid-cols-2 lg:grid-cols-4">
      {features.map((feature) => (
        <article
          key={feature.title}
          className="border-border flex min-w-0 flex-col border-t pt-5"
        >
          <h3 className="text-foreground text-lg leading-snug font-semibold tracking-tight break-keep">
            {feature.title}
          </h3>
          {feature.description ? (
            <p className="text-muted-foreground mt-2 text-sm leading-relaxed break-keep">
              {feature.description}
            </p>
          ) : null}
          {feature.href ? (
            <Link
              href={codedHref(feature.href, locale)}
              className="text-primary mt-auto inline-flex min-h-11 items-center pt-4 text-sm font-medium underline-offset-4 hover:underline"
            >
              {feature.label || screenText(locale, '자세히 보기', 'Learn more')}
            </Link>
          ) : null}
        </article>
      ))}
    </div>
  );
}

export function StatBand({
  stats,
  locale = 'ko',
}: Readonly<{ stats: readonly BindingStat[]; locale?: ScreenLocale }>) {
  if (stats.length === 0) return null;
  return (
    <section
      aria-label={screenText(locale, '주요 지표', 'Key metrics')}
      className="sunset-region-stat-band border-border border-y"
    >
      <dl className="grid grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <div
            key={`${stat.label}-${index}`}
            className="border-border min-w-0 px-5 py-8 first:pl-0 sm:px-8 sm:first:pl-0 [&:nth-child(n+3)]:border-t lg:[&:nth-child(n+3)]:border-t-0"
          >
            <dd className="text-foreground text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
              {stat.value}
            </dd>
            <dt className="text-muted-foreground mt-2 text-sm break-keep">
              {stat.label}
            </dt>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function QuickLinkIndex({
  links,
  ariaLabel,
  locale = 'ko',
}: Readonly<{
  links: readonly BindingLink[];
  ariaLabel?: string;
  locale?: ScreenLocale;
}>) {
  if (links.length === 0) return null;
  return (
    <section
      className="sunset-region-quick-menu"
      aria-label={ariaLabel ?? screenText(locale, '바로가기', 'Shortcuts')}
    >
      <ul className="border-border border-t">
        {links.map((link) => (
          <li
            key={`${link.label}-${link.href}`}
            className="border-border border-b"
          >
            <Link
              href={codedHref(link.href, locale)}
              className="group flex min-h-11 flex-col gap-1 py-5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-10"
            >
              <span className="text-foreground shrink-0 text-xl font-semibold tracking-tight group-hover:underline group-hover:underline-offset-4 sm:text-2xl">
                {link.label}
              </span>
              {link.description ? (
                <span className="text-muted-foreground text-sm leading-relaxed break-keep sm:max-w-md sm:text-right sm:text-base">
                  {link.description}
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CtaBand({
  eyebrow = 'Get started',
  title,
  description,
  ctaLabel,
  ctaHref,
  secondaryLabel,
  secondaryHref,
  locale = 'ko',
}: Readonly<{
  eyebrow?: string;
  title: string;
  description?: string;
  ctaLabel?: string;
  ctaHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  locale?: ScreenLocale;
}>) {
  return (
    <section className="sunset-region-cta-band bg-[hsl(var(--sunset-ink))] px-6 py-12 text-white sm:px-12 sm:py-16">
      <div className="grid items-center gap-8 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.14em] text-[hsl(var(--sunset-amber))] uppercase">
            {eyebrow}
          </p>
          <h2 className="mt-4 text-3xl leading-tight font-semibold tracking-tight break-keep sm:text-4xl">
            {title}
          </h2>
          {description ? (
            <p className="mt-3 max-w-xl text-sm leading-relaxed break-keep text-white/70 sm:text-base">
              {description}
            </p>
          ) : null}
        </div>
        {ctaLabel && ctaHref ? (
          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
            <Link
              href={codedHref(ctaHref, locale)}
              className="inline-flex h-12 w-full items-center justify-center rounded-full bg-white px-6 text-[15px] font-medium text-[hsl(var(--sunset-ink))] transition-colors hover:bg-[hsl(var(--sunset-amber))] sm:w-auto sm:flex-1 lg:w-full lg:flex-none"
            >
              {ctaLabel}
            </Link>
            {secondaryLabel && secondaryHref ? (
              <Link
                href={codedHref(secondaryHref, locale)}
                className="inline-flex h-12 w-full items-center justify-center rounded-full border border-white/40 px-6 text-[15px] font-medium text-white transition-colors hover:border-white sm:w-auto sm:flex-1 lg:w-full lg:flex-none"
              >
                {secondaryLabel}
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
