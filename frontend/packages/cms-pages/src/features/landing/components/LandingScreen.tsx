import { parseBindingParams } from '../../../lib/binding-params';
import { screenText } from '../../../lib/locale';
import { withPublicPathSuffix } from '../../../lib/public-path-suffix';
import type { ScreenProps } from '../../../types';
import { Breadcrumb } from '../../shared/components/Breadcrumb';
import {
  CtaBand,
  FeatureGrid,
  PageHero,
  QuickLinkIndex,
  SectionHeader,
  StatBand,
} from '../../shared/components/CodedSections';

/**
 * LANDING 템플릿: 코딩 구성 서브페이지(캠페인·서비스 소개 등).
 * 문구·기능·지표·바로가기는 사이트 노드 binding_params로 운영자가 바꾸고,
 * 비어 있으면 기본 안내 구성으로 표시된다. 게시물 목록은 붙지 않는다.
 */
export function LandingScreen(props: ScreenProps) {
  const params = parseBindingParams(props.bindingParams);
  const locale = props.locale ?? 'ko';
  const t = (ko: string, en: string) => screenText(locale, ko, en);
  const features = params.featuresConfigured
    ? params.features
    : [
        {
          title: t('템플릿으로 빠르게 작성', 'Write faster with templates'),
          description: t(
            '목적에 맞는 서식으로 시작해 결재를 거쳐 발행합니다.',
            'Start from a fit-for-purpose format and publish through approval.',
          ),
          href: '/contents',
          label: t('사용설명서 보기', 'View manual'),
        },
        {
          title: t('검색·AI 노출 최적화', 'Search and AI visibility'),
          description: t(
            '구조화 데이터로 검색과 AI가 정확히 인용하게 만듭니다.',
            'Structured data helps search engines and AI cite you accurately.',
          ),
          href: '/contents',
          label: t('소개 보기', 'View about'),
        },
        {
          title: t('배너·팝업 운영', 'Banners and popups'),
          description: t(
            '노출 기간과 위치를 정해 배너와 팝업을 운영합니다.',
            'Run banners and popups by placement and schedule.',
          ),
          href: '/contents',
          label: t('공지사항 보기', 'View notices'),
        },
        {
          title: t('통합검색', 'Search'),
          description: t(
            '게시된 모든 콘텐츠를 한 번에 검색합니다.',
            'Search all published contents at once.',
          ),
          href: '/search',
          label: t('지금 검색하기', 'Search now'),
        },
      ];
  return (
    <div className="sunset-screen-landing space-y-16 sm:space-y-24">
      <div className="space-y-4">
        <Breadcrumb
          ariaLabel={t('현재 위치', 'Breadcrumb')}
          items={[
            { label: t('홈', 'Home'), href: '/' },
            {
              label:
                props.nodeName?.trim() || params.title || t('소개', 'About'),
            },
          ]}
        />
        <PageHero
          eyebrow={params.eyebrow || 'SUNSET CMS'}
          title={
            params.title ||
            t('콘텐츠 운영을 하나의 흐름으로', 'Content operations in one flow')
          }
          description={
            params.description ||
            t(
              '작성부터 결재, 발행, 검색·AI 노출까지. 대형 사이트 운영에 필요한 구성을 템플릿과 컴포넌트로 빠르게 만듭니다.',
              'From authoring to approval, publishing, and search/AI visibility — build large-site structures fast with templates and components.',
            )
          }
          imageUrl={params.heroImageUrl || undefined}
          ctaLabel={params.ctaLabel || t('처음 시작하기', 'Get started')}
          ctaHref={params.ctaHref || withPublicPathSuffix('/contents')}
          secondaryLabel={params.secondaryLabel || t('소개 보기', 'View about')}
          secondaryHref={params.secondaryHref || '/search'}
          locale={locale}
        />
      </div>
      {params.stats.length > 0 ? (
        <StatBand stats={params.stats} locale={locale} />
      ) : null}
      {features.length > 0 ? (
        <section>
          <SectionHeader
            title={t('이렇게 운영합니다', 'How it works')}
            description={t(
              '단계마다 필요한 도구가 준비되어 있습니다.',
              'The tools you need at every step.',
            )}
            locale={locale}
          />
          <FeatureGrid features={features} locale={locale} />
        </section>
      ) : null}
      {params.quickLinks.length > 0 ? (
        <QuickLinkIndex links={params.quickLinks} locale={locale} />
      ) : null}
      <CtaBand
        title={t(
          '처음이신가요? 가이드부터 따라 해 보세요',
          'New here? Start with the guide',
        )}
        description={t(
          '로그인부터 첫 발행까지 단계별로 안내합니다.',
          'Step-by-step from sign-in to your first publish.',
        )}
        ctaLabel={params.ctaLabel || t('처음 시작하기', 'Get started')}
        ctaHref={params.ctaHref || withPublicPathSuffix('/contents')}
        secondaryLabel={t('자주 묻는 질문', 'Frequently asked questions')}
        secondaryHref={withPublicPathSuffix('/search')}
        locale={locale}
      />
    </div>
  );
}
