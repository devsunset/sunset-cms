import Link from 'next/link';

import { SearchPage } from '@/features/search/components/SearchPage';
import { featureEnabled } from '@/features/site/lib/site-config';
import { getSiteConfig } from '@/features/site/services/site-config-server';

import { withPublicPathSuffix } from '@sunset/cms-pages';

export const dynamic = 'force-dynamic';

/**
 * 통합검색 페이지. 사이트 설정에서 검색을 끄면 검색 화면 대신 안내를
 * 보여 준다(검색 API도 서버에서 403으로 막힌다).
 */
export default async function SearchRoutePage() {
  const config = await getSiteConfig();
  if (!featureEnabled(config, 'SEARCH')) {
    return (
      <section className="mx-auto w-full max-w-2xl py-16 text-center">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight">
          검색을 사용할 수 없습니다
        </h1>
        <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
          사이트 운영 설정으로 검색 기능이 꺼져 있습니다. 메뉴에서 원하는 콘텐츠를 찾아보세요.
        </p>
        <Link
          href={withPublicPathSuffix('/contents')}
          className="border-border text-foreground hover:border-foreground mt-6 inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-medium transition-colors"
        >
          전체 콘텐츠 보기
        </Link>
      </section>
    );
  }
  return <SearchPage />;
}
