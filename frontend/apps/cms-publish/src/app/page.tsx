export const revalidate = 60;

import { AppScreenPage } from '@/features/content/components/AppScreenPage';
import { resolvePublishedPath } from '@/features/content/services/content';
import { BannerSlot } from '@/features/site/components/BannerSlot';
import { getSiteLocale } from '@/features/site/services/locale-server';
import { BANNER_PLACEMENTS } from '@/features/site/types/site';

/**
 * 루트 홈(/)은 @sunset/cms-pages registry의 HOME_MAIN 코딩 구성을 사용한다.
 * 섹션 순서·지표·기능 문구는 루트 노드 binding_params로 운영자가 바꾼다.
 * 히어로 캐러셀(HOME_HERO)과 상단 카드 배너(HOME_TOP)는 배너 관리에서 등록한다.
 */
export default async function RootPage() {
  const [{ resolved }, locale] = await Promise.all([
    resolvePublishedPath('/'),
    getSiteLocale(),
  ]);
  return (
    <>
      <BannerSlot placement={BANNER_PLACEMENTS.homeHero} variant="carousel" />
      <BannerSlot placement={BANNER_PLACEMENTS.homeTop} />
      <AppScreenPage
        screenKey="HOME_MAIN"
        bindingParams={resolved?.bindingParams ?? null}
        locale={locale}
      />
    </>
  );
}
