import type { ReactNode } from 'react';
import Link from 'next/link';

import { parseBindingParams } from '../../../lib/binding-params';
import {
  localizedScreenHref,
  type ScreenLocale,
  screenText,
} from '../../../lib/locale';
import { withPublicPathSuffix } from '../../../lib/public-path-suffix';
import { buildPublishedContentListHref } from '../../../lib/published-content-href';
import type { ScreenProps } from '../../../types';
import { StatBand } from '../../shared/components/CodedSections';
import { useHomeScreenModel } from '../hooks/use-home-screen-model';
import type { HomeContentItem } from '../types/home-types';

/** 공개 화면 날짜: YYYY.MM.DD (초·ISO 원문 노출 금지). */
function formatHomeDate(input: string | null | undefined): string {
  if (!input) return '';
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}

const MENU_DESCRIPTIONS: Record<ScreenLocale, Record<string, string>> = {
  ko: {
    '제품 소개': '제품 소개·아키텍처·구현 기술·기능을 안내합니다.',
    공지사항: '운영 정책과 변경 사항을 게시합니다.',
    사용설명서: '설치부터 관리자 메뉴 44종 사용법까지 단계별로 안내합니다.',
    FAQ: '자주 묻는 질문과 답변을 모았습니다.',
  },
  en: {
    Product: 'Product overview, architecture, technology, and features.',
    Notices: 'Policies and changes are posted here.',
    Manual: 'From installation to all 44 admin menu guides, step by step.',
    FAQ: 'Frequently asked questions and answers.',
  },
};

function defaultFeatures(locale: ScreenLocale) {
  const t = (ko: string, en: string) => screenText(locale, ko, en);
  return [
    {
      title: t('템플릿으로 빠르게 작성', 'Write faster with templates'),
      description: t(
        '기본 글·일반 페이지·공지·FAQ·가이드, 목적에 맞는 서식으로 바로 시작합니다.',
        'Start right away with formats for articles, pages, notices, FAQs, and guides.',
      ),
      slug: 'writing-with-templates',
      fallbackMenu: '사용설명서',
      linkLabel: t('템플릿 안내 보기', 'About templates'),
    },
    {
      title: t('결재를 거친 발행', 'Publish through approval'),
      description: t(
        '작성한 콘텐츠는 결재 승인을 거쳐 발행되고, 수정은 새 리비전으로 이력이 남습니다.',
        'Content is published after approval, and every edit leaves a revision history.',
      ),
      slug: 'getting-started',
      fallbackMenu: '사용설명서',
      linkLabel: t('발행 절차 보기', 'Publishing workflow'),
    },
    {
      title: t('검색·AI 노출 최적화', 'Search and AI visibility'),
      description: t(
        'SEO 설명, AI 요약, FAQ 구조화 데이터로 검색과 AI 인용 가능성을 높입니다.',
        'SEO descriptions, AI summaries, and FAQ structured data improve search and AI citation.',
      ),
      slug: 'about-sunset-cms',
      fallbackMenu: '제품 소개',
      linkLabel: t('제품 소개에서 확인하기', 'See the overview'),
    },
    {
      title: t('통합검색으로 한 번에', 'Search everything at once'),
      description: t(
        '게시된 모든 콘텐츠를 제목과 본문으로 검색해 필요한 안내를 바로 찾습니다.',
        'Search every published title and body to find guidance immediately.',
      ),
      slug: '',
      fallbackMenu: '',
      linkLabel: t('지금 검색하기', 'Search now'),
    },
  ] as const;
}

const KICKER = 'text-xs font-semibold uppercase tracking-[0.14em] text-primary';

function SectionHeader({
  title,
  description,
  href,
  linkLabel,
  locale = 'ko',
}: Readonly<{
  title: string;
  description?: string;
  href: string;
  linkLabel: string;
  locale?: ScreenLocale;
}>) {
  return (
    <div className="sunset-region-section-header border-border mb-2 flex items-end justify-between gap-4 border-b pb-5">
      <div className="min-w-0">
        <h2 className="text-foreground text-3xl font-semibold tracking-tight break-keep sm:text-4xl">
          {title}
        </h2>
        {description ? (
          <p className="text-muted-foreground mt-2 text-sm break-keep sm:text-base">
            {description}
          </p>
        ) : null}
      </div>
      <Link
        href={localizedScreenHref(withPublicPathSuffix(href), locale)}
        className="text-primary inline-flex min-h-11 shrink-0 items-center text-sm font-medium underline-offset-4 hover:underline"
      >
        {linkLabel}
      </Link>
    </div>
  );
}

/** 공통 기사 행: 킥커·제목·요약·날짜, ogImage가 있을 때만 썸네일. */
function ArticleRow({
  item,
  category,
  locale = 'ko',
}: Readonly<{
  item: HomeContentItem;
  category: string;
  locale?: ScreenLocale;
}>) {
  const date = formatHomeDate(item.publishedAt ?? item.createdAt);
  return (
    <Link
      href={localizedScreenHref(buildPublishedContentListHref(item), locale)}
      className="group border-border flex items-start gap-5 border-b py-6 sm:gap-8"
    >
      <span className="min-w-0 flex-1">
        <span className={KICKER}>{category}</span>
        <span
          className="text-foreground mt-1.5 line-clamp-2 block text-xl leading-snug font-semibold tracking-tight break-keep transition-colors group-hover:text-primary sm:text-2xl"
        >
          {item.title}
        </span>
        {item.summary ? (
          <span
            className="text-muted-foreground mt-2 line-clamp-2 block max-w-3xl text-sm leading-relaxed break-keep sm:text-base"
          >
            {item.summary}
          </span>
        ) : null}
        {date ? (
          <span className="text-muted-foreground mt-3 block text-xs tabular-nums">
            {date}
          </span>
        ) : null}
      </span>
      {item.ogImage ? (
        // ogImage는 운영자 지정 주소라 next/image 도메인 제한을 받지 않는다.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.ogImage}
          alt=""
          loading="lazy"
          className="aspect-[16/10] w-24 shrink-0 rounded-lg object-cover sm:w-40"
        />
      ) : null}
    </Link>
  );
}

const HOME_SECTION_KEYS = [
  'hero',
  'quickMenu',
  'stats',
  'latest',
  'features',
  'cta',
] as const;

/**
 * 홈 코딩 구성. 히어로 문구(제목·부제·설명·이미지·CTA)와 섹션 순서·표시,
 * 지표·기능 소개는 루트 노드 binding_params로 운영자가 바꾼다(없으면 기본 구성).
 */
export function HomeScreen(props: ScreenProps) {
  const locale = props.locale ?? 'ko';
  const t = (ko: string, en: string) => screenText(locale, ko, en);
  const params = parseBindingParams(props.bindingParams);
  const title = params.title || 'SUNSET CMS';
  const eyebrow = params.eyebrow || 'Content Operations Platform';
  const subtitle =
    params.subtitle ||
    t(
      '작성부터 결재, 발행, 검색·AI 노출까지 하나의 흐름으로 관리하세요',
      'Manage authoring, approval, publishing, and search/AI visibility in one flow',
    );
  const description =
    params.description ||
    t(
      '템플릿으로 빠르게 작성하고, 결재를 거쳐 발행하고, 구조화 데이터로 검색과 AI가 정확히 인용하게 만듭니다.',
      'Write with templates, publish through approval, and let structured data help search and AI cite you accurately.',
    );
  const { contents, menus, hasContents, error } = useHomeScreenModel(locale);
  const quickMenus = menus;
  const menuNameByPath = new Map(
    quickMenus.map((menu) => [menu.path.replace(/^\/+|\/+$/g, ''), menu.name]),
  );
  const categoryOf = (item: HomeContentItem): string => {
    const segment =
      (item.siteNodePath ?? '').replace(/^\/+|\/+$/g, '').split('/')[0] ?? '';
    return menuNameByPath.get(segment) ?? t('콘텐츠', 'Contents');
  };
  const noticeSegment =
    quickMenus
      .find((menu) => ['공지사항', 'Notices'].includes(menu.name.trim()))
      ?.path.replace(/^\/+|\/+$/g, '')
      .split('/')[0] ?? 'menu2';
  const notices = contents.filter(
    (item) =>
      (item.siteNodePath ?? '').replace(/^\/+|\/+$/g, '').split('/')[0] ===
      noticeSegment,
  );
  const noticeList = [
    ...notices,
    ...contents.filter(
      (item) => !notices.some((notice) => notice.id === item.id),
    ),
  ].slice(0, 4);
  // 소식 목록과 최신 콘텐츠가 같은 글을 두 번 보여 주지 않게 한다.
  // 제외 후 목록이 너무 적어지면(초기 데이터) 전체에서 채운다.
  const restContents = contents.filter(
    (item) => !noticeList.some((notice) => notice.id === item.id),
  );
  const latestCards = (
    restContents.length >= 3 ? restContents : contents
  ).slice(0, 6);

  // CTA·기능 링크는 실데이터(콘텐츠 슬러그·메뉴 경로)에서 찾고,
  // 없을 때만 같은 이름의 메뉴, 그래도 없으면 전체 콘텐츠로 보낸다.
  const menuPathByName = (name: string): string => {
    const aliases = new Map<string, string[]>([
      ['사용설명서', ['사용설명서', 'Manual', '가이드', 'Guide']],
      ['제품 소개', ['제품 소개', 'Product', '소개', 'About']],
      ['공지사항', ['공지사항', 'Notices']],
      ['FAQ', ['FAQ']],
    ]);
    const menu = quickMenus.find((item) =>
      (aliases.get(name) ?? [name]).includes(item.name.trim()),
    );
    if (!menu) return '/contents';
    return menu.path.startsWith('/') ? menu.path : `/${menu.path}`;
  };
  const homeFeatures = params.featuresConfigured
    ? params.features.map((feature) => ({
        title: feature.title,
        description: feature.description,
        slug: '',
        fallbackMenu: '',
        linkLabel: feature.label || t('자세히 보기', 'Learn more'),
        href: feature.href ?? '',
      }))
    : defaultFeatures(locale).map((feature) => ({ ...feature, href: '' }));
  const hrefForSlug = (slug: string, fallbackMenu: string): string => {
    const item = contents.find((content) => content.slug === slug);
    if (item)
      return localizedScreenHref(buildPublishedContentListHref(item), locale);
    return localizedScreenHref(
      withPublicPathSuffix(menuPathByName(fallbackMenu)),
      locale,
    );
  };
  const bindingHref = (href: string): string =>
    href.startsWith('/')
      ? localizedScreenHref(withPublicPathSuffix(href), locale)
      : href;
  const primaryCta = {
    label: params.ctaLabel || t('처음 시작하기', 'Get started'),
    href:
      params.ctaLabel && params.ctaHref
        ? bindingHref(params.ctaHref)
        : hrefForSlug('getting-started', '사용설명서'),
  };
  const secondaryCta = {
    label: params.secondaryLabel || t('SUNSET CMS 소개', 'About SUNSET CMS'),
    href:
      params.secondaryLabel && params.secondaryHref
        ? bindingHref(params.secondaryHref)
        : hrefForSlug('about-sunset-cms', '제품 소개'),
  };
  const featureHref = (feature: (typeof homeFeatures)[number]): string => {
    if (feature.href) {
      return feature.href.startsWith('/')
        ? localizedScreenHref(withPublicPathSuffix(feature.href), locale)
        : feature.href;
    }
    if (feature.slug) return hrefForSlug(feature.slug, feature.fallbackMenu);
    // href 없는 커스텀 기능은 검색으로 보내지 않는다(랜딩과 동일하게 링크 없음).
    return '';
  };

  const sections = new Map<string, ReactNode>([
    [
      'hero',
      <section key="hero" className="sunset-region-hero pt-4 sm:pt-10">
        <div className="grid gap-12 lg:grid-cols-[1.25fr_0.75fr] lg:gap-16">
          <div className="min-w-0">
            <p className={KICKER}>{eyebrow}</p>
            <h1 className="text-foreground mt-4 text-5xl leading-[1.02] font-semibold tracking-tight break-keep sm:text-8xl">
              {title}
            </h1>
            <p className="text-foreground mt-6 max-w-2xl text-2xl leading-snug font-normal tracking-tight break-keep sm:text-[32px]">
              {subtitle}
            </p>
            <p className="text-muted-foreground mt-4 max-w-xl text-base leading-relaxed break-keep sm:text-lg">
              {description}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link
                href={primaryCta.href}
                className="bg-foreground text-background hover:bg-primary hover:text-primary-foreground inline-flex h-12 items-center justify-center rounded-full px-7 text-[15px] font-medium transition-colors"
              >
                {primaryCta.label}
              </Link>
              <Link
                href={secondaryCta.href}
                className="text-foreground hover:text-primary inline-flex min-h-11 items-center text-[15px] font-medium underline underline-offset-4 transition-colors"
              >
                {secondaryCta.label}
              </Link>
            </div>
            <ul className="border-border text-muted-foreground mt-12 flex flex-wrap gap-x-8 gap-y-2 border-t pt-5 text-sm">
              <li>{t('기본 템플릿 5종', '5 starter templates')}</li>
              <li>
                {t(
                  '결재 발행·리비전 이력',
                  'Approval publishing and revisions',
                )}
              </li>
              <li>
                {t(
                  'GEO 점수·AI 인용 추적',
                  'GEO score and AI citation tracking',
                )}
              </li>
            </ul>
          </div>
          <aside className="sunset-region-notice-panel min-w-0" aria-label={t('최신 소식', 'Latest news')}>
            {params.heroImageUrl ? (
              // 운영자 지정 히어로 이미지(next/image 도메인 제한 회피)
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={params.heroImageUrl}
                alt=""
                className="mb-6 aspect-[16/10] w-full rounded-lg object-cover"
              />
            ) : null}
            <div className="border-border flex items-center justify-between gap-3 border-b pb-3">
              <h2 className="text-foreground text-sm font-semibold tracking-tight">
                {t('최신 소식', 'Latest news')}
              </h2>
              <Link
                href={localizedScreenHref(
                  withPublicPathSuffix('/contents'),
                  locale,
                )}
                className="text-primary inline-flex min-h-11 shrink-0 items-center text-sm font-medium underline-offset-4 hover:underline"
              >
                {t('전체 보기', 'View all')}
              </Link>
            </div>
            {noticeList.length > 0 ? (
              <ul>
                {noticeList.map((item) => (
                  <li key={item.id} className="border-border border-b">
                    <Link
                      href={localizedScreenHref(
                        buildPublishedContentListHref(item),
                        locale,
                      )}
                      className="group block min-h-11 py-4"
                    >
                      <span
                        className="text-foreground block leading-snug font-medium break-keep transition-colors group-hover:text-primary"
                      >
                        {item.title}
                      </span>
                      <span className="text-muted-foreground mt-1 block text-xs">
                        {categoryOf(item)}
                        {formatHomeDate(item.publishedAt ?? item.createdAt)
                          ? ` · ${formatHomeDate(item.publishedAt ?? item.createdAt)}`
                          : ''}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="border-border text-muted-foreground border-b py-4 text-sm leading-relaxed break-keep">
                {error
                  ? t(
                      '최신 소식을 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.',
                      'Could not load the latest news. Please try again shortly.',
                    )
                  : t(
                      '게시된 소식이 아직 없습니다. 공지사항에서 새 소식을 확인하세요.',
                      'No news published yet. Check Notices for updates.',
                    )}
              </p>
            )}
            <Link
              href={localizedScreenHref(
                withPublicPathSuffix(menuPathByName('공지사항')),
                locale,
              )}
              className="text-foreground hover:text-primary mt-4 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4 transition-colors"
            >
              {t('공지사항 바로가기', 'Go to Notices')}
            </Link>
          </aside>
        </div>
      </section>,
    ],
    [
      'quickMenu',
      <section key="quickMenu" className="sunset-region-quick-menu" aria-label={t('빠른 메뉴', 'Quick menus')}>
        <ul className="border-border border-t">
          {quickMenus.map((menu) => (
            <li key={menu.id} className="border-border border-b">
              <Link
                href={localizedScreenHref(
                  withPublicPathSuffix(
                    menu.path.startsWith('/') ? menu.path : `/${menu.path}`,
                  ),
                  locale,
                )}
                className="group flex min-h-11 flex-col gap-1 py-5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-10"
              >
                <span className="text-foreground shrink-0 text-xl font-semibold tracking-tight transition-colors group-hover:text-primary sm:text-2xl">
                  {menu.name}
                </span>
                <span className="text-muted-foreground text-sm leading-relaxed break-keep sm:max-w-md sm:text-right sm:text-base">
                  {Reflect.get(
                    locale === 'en'
                      ? MENU_DESCRIPTIONS.en
                      : MENU_DESCRIPTIONS.ko,
                    menu.name.trim(),
                  ) ??
                    t(
                      '게시된 콘텐츠를 확인하세요.',
                      'Browse published contents.',
                    )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>,
    ],
    [
      'latest',
      <section key="latest" className="sunset-region-latest">
        <SectionHeader
          title={t('최신 콘텐츠', 'Latest contents')}
          description={t(
            '최근에 발행된 안내와 공지를 한눈에 확인하세요.',
            'See recently published guides and notices at a glance.',
          )}
          href={withPublicPathSuffix('/contents')}
          linkLabel={t('전체 보기', 'View all')}
          locale={locale}
        />
        {error ? (
          <p className="border-destructive bg-destructive/5 text-destructive mt-4 border-l-2 px-4 py-3 text-sm">
            {error}
          </p>
        ) : null}
        {hasContents && latestCards.length > 0 ? (
          <div>
            {latestCards.map((item) => (
              <ArticleRow
                key={item.id}
                item={item}
                category={categoryOf(item)}
                locale={locale}
              />
            ))}
          </div>
        ) : (
          !error && (
            <p className="border-border text-muted-foreground border-b px-6 py-16 text-center">
              {t('게시된 콘텐츠가 없습니다.', 'No published contents yet.')}
            </p>
          )
        )}
      </section>,
    ],
    [
      'features',
      homeFeatures.length === 0 ? null : (
        <section key="features" className="sunset-region-features">
          <SectionHeader
            title={t('이렇게 운영합니다', 'How it works')}
            description={t(
              '작성에서 노출까지, 단계마다 필요한 도구가 준비되어 있습니다.',
              'From authoring to visibility, the tools for every step.',
            )}
            href={menuPathByName('사용설명서')}
            linkLabel={t('사용설명서 보기', 'View manual')}
            locale={locale}
          />
          <div className="grid gap-x-8 gap-y-10 pt-8 sm:grid-cols-2 lg:grid-cols-4">
            {homeFeatures.map((feature) => (
              <article
                key={feature.title}
                className="border-border flex min-w-0 flex-col border-t pt-5"
              >
                <h3 className="text-foreground text-lg leading-snug font-semibold tracking-tight break-keep">
                  {feature.title}
                </h3>
                <p className="text-muted-foreground mt-2 text-sm leading-relaxed break-keep">
                  {feature.description}
                </p>
                {featureHref(feature) ? (
                  <Link
                    href={featureHref(feature)}
                    className="text-primary mt-auto inline-flex min-h-11 items-center pt-4 text-sm font-medium underline-offset-4 hover:underline"
                  >
                    {feature.linkLabel}
                  </Link>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      ),
    ],
    [
      'cta',
      <section
        key="cta"
        className="sunset-region-cta-band bg-[hsl(var(--sunset-ink))] px-6 py-12 text-white sm:px-12 sm:py-16"
      >
        <div className="grid items-center gap-8 lg:grid-cols-[1.3fr_0.7fr]">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-[0.14em] text-[hsl(var(--sunset-amber))] uppercase">
              Get started
            </p>
            <h2 className="mt-4 text-3xl leading-tight font-semibold tracking-tight break-keep sm:text-4xl">
              {t(
                '처음이신가요? 사용설명서부터 따라 해 보세요',
                'New here? Start with the guide',
              )}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed break-keep text-white/70 sm:text-base">
              {t(
                '로그인부터 첫 발행까지 단계별로 안내합니다. 궁금한 점은 FAQ에서 바로 확인할 수 있습니다.',
                'Step-by-step from sign-in to your first publish. Answers are in the FAQ.',
              )}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
            <Link
              href={primaryCta.href}
              className="inline-flex h-12 w-full items-center justify-center rounded-full bg-white px-6 text-[15px] font-medium text-[hsl(var(--sunset-ink))] transition-colors hover:bg-[hsl(var(--sunset-amber))] sm:w-auto sm:flex-1 lg:w-full lg:flex-none"
            >
              {primaryCta.label}
            </Link>
            <Link
              href={hrefForSlug('faq', 'FAQ')}
              className="inline-flex h-12 w-full items-center justify-center rounded-full border border-white/40 px-6 text-[15px] font-medium text-white transition-colors hover:border-white sm:w-auto sm:flex-1 lg:w-full lg:flex-none"
            >
              {t('자주 묻는 질문', 'Frequently asked questions')}
            </Link>
          </div>
        </div>
      </section>,
    ],
    [
      'stats',
      params.stats.length > 0 ? (
        <StatBand stats={params.stats} locale={locale} />
      ) : null,
    ],
  ]);
  const requested = params.sections?.filter((key) =>
    (HOME_SECTION_KEYS as readonly string[]).includes(key),
  );
  const order =
    params.sections == null
      ? [...HOME_SECTION_KEYS]
      : [...new Set(requested ?? [])];
  return (
    <div className="sunset-screen-home space-y-16 sm:space-y-24">
      {order.map((key) => (
        <div key={key} className="contents">
          {sections.get(key)}
        </div>
      ))}
    </div>
  );
}
