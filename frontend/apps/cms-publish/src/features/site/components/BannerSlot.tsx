import { getSiteLocale } from '../services/locale-server';
import { getPublicBanners } from '../services/site-server';
import { BannerSlotClient, type BannerSlotVariant } from './BannerSlotClient';

export type { BannerSlotVariant };

/**
 * placement 슬롯 배너 영역. 등록된 배너가 없거나 API가 실패하면 아무것도 렌더하지 않는다.
 * author 배너 관리에서 같은 placementCode로 등록해야 노출된다.
 * 언어(locale)는 서버에서 걸러 오고, 개인화 타게팅·A/B 변형 선택과
 * 노출·클릭 기록은 클라이언트(BannerSlotClient)가 담당한다.
 * variant: stack(카드 나열, 기본) · carousel(히어로) · bar(상단 띠배너)
 */
export async function BannerSlot({
  placement,
  variant = 'stack',
}: Readonly<{ placement: string; variant?: BannerSlotVariant }>) {
  const locale = await getSiteLocale();
  const banners = await getPublicBanners(placement, locale);
  if (banners.length === 0) {
    return null;
  }
  return <BannerSlotClient banners={banners} variant={variant} locale={locale} />;
}
