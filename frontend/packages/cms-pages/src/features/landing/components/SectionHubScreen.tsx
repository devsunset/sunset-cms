import { parseBindingParams } from '../../../lib/binding-params';
import { screenText } from '../../../lib/locale';
import { NodeContentsList } from '../../default/components/NodeContentsList';
import type { DefaultNodeContentsProps } from '../../default/types/default-types';
import { Breadcrumb } from '../../shared/components/Breadcrumb';
import {
  FeatureGrid,
  PageHero,
  QuickLinkIndex,
  SectionHeader,
  StatBand,
} from '../../shared/components/CodedSections';

/**
 * SECTION_HUB 템플릿: 대형 사이트 섹션 첫 화면.
 * 코딩 히어로 + 바로가기/기능/지표(binding_params) 아래에
 * 해당 경로 하위 발행 콘텐츠 목록을 붙인다.
 */
export function SectionHubScreen(props: DefaultNodeContentsProps) {
  const params = parseBindingParams(props.bindingParams);
  const locale = props.locale ?? 'ko';
  const title =
    params.title ||
    props.localizedNodeName?.trim() ||
    props.nodeName?.trim() ||
    props.path;
  return (
    <div className="sunset-screen-section-hub space-y-16 sm:space-y-20">
      <div className="space-y-4">
        <Breadcrumb
          ariaLabel={screenText(locale, '현재 위치', 'Breadcrumb')}
          items={[
            {
              label: screenText(locale, '홈', 'Home'),
              href: '/',
            },
            { label: title },
          ]}
        />
        <PageHero
          eyebrow={params.eyebrow || undefined}
          title={title}
          description={params.description || undefined}
          imageUrl={params.heroImageUrl || undefined}
          ctaLabel={params.ctaLabel || undefined}
          ctaHref={params.ctaHref || undefined}
          secondaryLabel={params.secondaryLabel || undefined}
          secondaryHref={params.secondaryHref || undefined}
          locale={locale}
        />
      </div>
      {params.quickLinks.length > 0 ? (
        <QuickLinkIndex
          links={params.quickLinks}
          ariaLabel={screenText(locale, '섹션 바로가기', 'Section shortcuts')}
          locale={locale}
        />
      ) : null}
      {params.stats.length > 0 ? (
        <StatBand stats={params.stats} locale={locale} />
      ) : null}
      {params.features.length > 0 ? (
        <section>
          <SectionHeader
            title={screenText(locale, '주요 안내', 'Highlights')}
            locale={locale}
          />
          <FeatureGrid features={params.features} locale={locale} />
        </section>
      ) : null}
      <NodeContentsList
        path={props.path}
        title={screenText(locale, '최신 콘텐츠', 'Latest contents')}
        total={props.total}
        listError={props.listError}
        contents={props.contents}
        listStyle={params.listStyle ?? props.listStyle}
        page={props.page}
        pageSize={props.pageSize}
        showSearch={params.showSearch}
        hideHeader
        locale={locale}
      />
    </div>
  );
}
