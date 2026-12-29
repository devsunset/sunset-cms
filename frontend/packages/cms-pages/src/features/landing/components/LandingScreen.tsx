import { parseBindingParams } from '../../../lib/binding-params';
import type { ScreenProps } from '../../../types';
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
  const features =
    params.featuresConfigured
      ? params.features
      : [
          {
            title: '템플릿으로 빠르게 작성',
            description: '목적에 맞는 서식으로 시작해 결재를 거쳐 발행합니다.',
            href: '/contents',
            label: '가이드 보기',
          },
          {
            title: '검색·AI 노출 최적화',
            description:
              '구조화 데이터로 검색과 AI가 정확히 인용하게 만듭니다.',
            href: '/contents',
            label: '소개 보기',
          },
          {
            title: '배너·팝업 운영',
            description: '노출 기간과 위치를 정해 배너와 팝업을 운영합니다.',
            href: '/contents',
            label: '공지사항 보기',
          },
          {
            title: '통합검색',
            description: '게시된 모든 콘텐츠를 한 번에 검색합니다.',
            href: '/search',
            label: '지금 검색하기',
          },
        ];
  return (
    <div className="space-y-16 sm:space-y-24">
      <PageHero
        eyebrow={params.eyebrow || 'SUNSET CMS'}
        title={params.title || '콘텐츠 운영을 하나의 흐름으로'}
        description={
          params.description ||
          '작성부터 결재, 발행, 검색·AI 노출까지. 대형 사이트 운영에 필요한 구성을 템플릿과 컴포넌트로 빠르게 만듭니다.'
        }
        imageUrl={params.heroImageUrl || undefined}
        ctaLabel={params.ctaLabel || '처음 시작하기'}
        ctaHref={params.ctaHref || '/contents'}
        secondaryLabel={params.secondaryLabel || '소개 보기'}
        secondaryHref={params.secondaryHref || '/search'}
      />
      {params.stats.length > 0 ? <StatBand stats={params.stats} /> : null}
      {features.length > 0 ? (
      <section>
        <SectionHeader
          title="이렇게 운영합니다"
          description="단계마다 필요한 도구가 준비되어 있습니다."
        />
        <FeatureGrid features={features} />
      </section>
      ) : null}
      {params.quickLinks.length > 0 ? (
        <QuickLinkIndex links={params.quickLinks} />
      ) : null}
      <CtaBand
        title="처음이신가요? 가이드부터 따라 해 보세요"
        description="로그인부터 첫 발행까지 단계별로 안내합니다."
        ctaLabel={params.ctaLabel || '처음 시작하기'}
        ctaHref={params.ctaHref || '/contents'}
        secondaryLabel="자주 묻는 질문"
        secondaryHref="/search"
      />
    </div>
  );
}
