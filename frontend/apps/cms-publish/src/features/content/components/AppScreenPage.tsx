import { notFound } from 'next/navigation';

import type { SiteLocale } from '@/features/site/lib/locale';

import { getAppScreen } from '@sunset/cms-pages';

export function AppScreenPage({
  screenKey,
  bindingParams,
  locale = 'ko',
}: Readonly<{
  screenKey: string;
  bindingParams?: Record<string, unknown> | null;
  locale?: SiteLocale;
}>) {
  const Screen = getAppScreen(screenKey.trim());
  if (Screen != null) {
    return <Screen bindingParams={bindingParams} locale={locale} />;
  }
  // 등록되지 않은 화면 키는 내부 플레이스홀더를 노출하지 않고 404로 처리한다.
  notFound();
}
