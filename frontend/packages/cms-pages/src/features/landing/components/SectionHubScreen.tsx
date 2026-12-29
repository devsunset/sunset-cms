import { parseBindingParams } from '../../../lib/binding-params';
import { NodeContentsList } from '../../default/components/NodeContentsList';
import type { DefaultNodeContentsProps } from '../../default/types/default.types';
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
  const title = params.title || props.nodeName?.trim() || props.path;
  return (
    <div className="space-y-16 sm:space-y-20">
      <PageHero
        eyebrow={params.eyebrow || undefined}
        title={title}
        description={params.description || undefined}
        imageUrl={params.heroImageUrl || undefined}
        ctaLabel={params.ctaLabel || undefined}
        ctaHref={params.ctaHref || undefined}
        secondaryLabel={params.secondaryLabel || undefined}
        secondaryHref={params.secondaryHref || undefined}
      />
      {params.quickLinks.length > 0 ? (
        <QuickLinkIndex links={params.quickLinks} ariaLabel="섹션 바로가기" />
      ) : null}
      {params.stats.length > 0 ? <StatBand stats={params.stats} /> : null}
      {params.features.length > 0 ? (
        <section>
          <SectionHeader title="주요 안내" />
          <FeatureGrid features={params.features} />
        </section>
      ) : null}
      <NodeContentsList
        path={props.path}
        title="최신 콘텐츠"
        total={props.total}
        listError={props.listError}
        contents={props.contents}
        listStyle={params.listStyle ?? props.listStyle}
        page={props.page}
        pageSize={props.pageSize}
        showSearch={params.showSearch}
        hideHeader
      />
    </div>
  );
}
