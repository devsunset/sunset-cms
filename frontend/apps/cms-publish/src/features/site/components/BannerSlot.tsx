import { getPublicBanners } from '../services/site-server';
import type { PublicBanner } from '../types/site';
import { BannerCarousel } from './BannerCarousel';
import { TopBannerBar } from './TopBannerBar';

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

export type BannerSlotVariant = 'stack' | 'carousel' | 'bar';

/**
 * placement 슬롯 배너 영역. 등록된 배너가 없거나 API가 실패하면 아무것도 렌더하지 않는다.
 * author 배너 관리에서 같은 placementCode로 등록해야 노출된다.
 * variant: stack(카드 나열, 기본) · carousel(히어로) · bar(상단 띠배너)
 */
export async function BannerSlot({
  placement,
  variant = 'stack',
}: Readonly<{ placement: string; variant?: BannerSlotVariant }>) {
  const banners = await getPublicBanners(placement);
  if (banners.length === 0) {
    return null;
  }
  if (variant === 'carousel') {
    return <BannerCarousel banners={banners} />;
  }
  if (variant === 'bar') {
    return <TopBannerBar banners={banners} />;
  }
  return (
    <section aria-label="배너" className="mb-6 space-y-3">
      {banners.map((banner) => {
        const className =
          'block overflow-hidden rounded-xl border border-border bg-card text-card-foreground';
        return banner.linkUrl ? (
          <a
            key={banner.id}
            href={banner.linkUrl}
            target={banner.targetWindow === 'BLANK' ? '_blank' : undefined}
            rel={
              banner.targetWindow === 'BLANK'
                ? 'noopener noreferrer'
                : undefined
            }
            aria-label={banner.title || '배너 링크'}
            className={`${className} hover:border-foreground/40 transition-colors`}
          >
            <BannerBody banner={banner} />
          </a>
        ) : (
          <div key={banner.id} className={className}>
            <BannerBody banner={banner} />
          </div>
        );
      })}
    </section>
  );
}
