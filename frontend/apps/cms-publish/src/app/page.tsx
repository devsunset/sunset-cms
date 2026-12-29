export const revalidate = 60;

import { AppScreenPage } from '@/features/content/components/AppScreenPage';
import { BannerSlot } from '@/features/site/components/BannerSlot';
import { BANNER_PLACEMENTS } from '@/features/site/types/site';

/**
 * 루트 홈(/)은 @sunset/cms-pages registry의 HOME_MAIN 화면을 사용한다.
 * (CMS 콘텐츠 목록형 기본 홈과 분리)
 */
export default function RootPage() {
  return (
    <>
      <BannerSlot placement={BANNER_PLACEMENTS.homeTop} />
      <AppScreenPage screenKey="HOME_MAIN" bindingParams={null} />
    </>
  );
}
