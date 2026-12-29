import type { ReactNode } from 'react';
import Link from 'next/link';

import { parseBindingParams } from '../../../lib/binding-params';
import { withPublicPathSuffix } from '../../../lib/public-path-suffix';
import { buildPublishedContentListHref } from '../../../lib/published-content-href';
import type { ScreenProps } from '../../../types';
import { StatBand } from '../../shared/components/CodedSections';
import { useHomeScreenModel } from '../hooks/use-home-screen-model';
import type { HomeContentItem } from '../types/home.types';

/** 공개 화면 날짜: YYYY.MM.DD (초·ISO 원문 노출 금지). */
function formatHomeDate(input: string | null | undefined): string {
  if (!input) return '';
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}

/** 메뉴 API가 비었을 때의 기본 구성(최초 등록 기준선 시드와 동일). */
const FALLBACK_MENUS = [
  { id: -1, name: '소개', path: '/menu1' },
  { id: -2, name: '공지사항', path: '/menu2' },
  { id: -3, name: '가이드', path: '/menu3' },
  { id: -4, name: 'FAQ', path: '/menu4' },
  { id: -5, name: '자료실', path: '/menu5' },
] as const;

const MENU_DESCRIPTIONS: Record<string, string> = {
  소개: 'SUNSET CMS의 기능과 이용 순서를 안내합니다.',
  공지사항: '운영 정책과 변경 사항을 게시합니다.',
  가이드: '로그인부터 발행까지 단계별 사용법입니다.',
  FAQ: '자주 묻는 질문과 답변을 모았습니다.',
  자료실: '서식과 운영 문서를 확인할 수 있습니다.',
};

const FEATURES = [
  {
    title: '템플릿으로 빠르게 작성',
    description:
      '기본 글·일반 페이지·공지·FAQ·가이드, 목적에 맞는 서식으로 바로 시작합니다.',
    slug: 'writing-with-templates',
    fallbackMenu: '가이드',
    linkLabel: '템플릿 안내 보기',
  },
  {
    title: '결재를 거친 발행',
    description:
      '작성한 콘텐츠는 결재 승인을 거쳐 발행되고, 수정은 새 리비전으로 이력이 남습니다.',
    slug: 'getting-started',
    fallbackMenu: '가이드',
    linkLabel: '발행 절차 보기',
  },
  {
    title: '검색·AI 노출 최적화',
    description:
      'SEO 설명, AI 요약, FAQ 구조화 데이터로 검색과 AI 인용 가능성을 높입니다.',
    slug: 'about-sunset-cms',
    fallbackMenu: '소개',
    linkLabel: '소개에서 확인하기',
  },
  {
    title: '통합검색으로 한 번에',
    description:
      '게시된 모든 콘텐츠를 제목과 본문으로 검색해 필요한 안내를 바로 찾습니다.',
    slug: '',
    fallbackMenu: '',
    linkLabel: '지금 검색하기',
  },
] as const;

const KICKER = 'text-xs font-semibold uppercase tracking-[0.14em] text-primary';

function SectionHeader({
  title,
  description,
  href,
  linkLabel,
}: Readonly<{
  title: string;
  description?: string;
  href: string;
  linkLabel: string;
}>) {
  return (
    <div className="border-border mb-2 flex items-end justify-between gap-4 border-b pb-5">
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
        href={withPublicPathSuffix(href)}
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
}: Readonly<{ item: HomeContentItem; category: string }>) {
  const date = formatHomeDate(item.publishedAt ?? item.createdAt);
  return (
    <Link
      href={buildPublishedContentListHref(item)}
      className="group border-border flex items-start gap-5 border-b py-6 sm:gap-8"
    >
      <span className="min-w-0 flex-1">
        <span className={KICKER}>{category}</span>
        <span
          className="text-foreground mt-1.5 line-clamp-2 block text-xl leading-snug font-semibold tracking-tight break-keep group-hover:underline group-hover:underline-offset-4 sm:text-2xl"
          title={item.title}
        >
          {item.title}
        </span>
        {item.summary ? (
          <span
            className="text-muted-foreground mt-2 line-clamp-2 block max-w-3xl text-sm leading-relaxed break-keep sm:text-base"
            title={item.summary}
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
          className="aspect-[4/3] w-24 shrink-0 rounded-lg object-cover sm:w-40"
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
  const params = parseBindingParams(props.bindingParams);
  const title = params.title || 'SUNSET CMS';
  const eyebrow = params.eyebrow || 'Content Operations Platform';
  const subtitle =
    params.subtitle ||
    '작성부터 결재, 발행, 검색·AI 노출까지 하나의 흐름으로 관리하세요';
  const description =
    params.description ||
    '템플릿으로 빠르게 작성하고, 결재를 거쳐 발행하고, 구조화 데이터로 검색과 AI가 정확히 인용하게 만듭니다.';
  const { contents, menus, hasContents, error } = useHomeScreenModel();
  const quickMenus = menus.length > 0 ? menus : [...FALLBACK_MENUS];
  const menuNameByPath = new Map(
    quickMenus.map((menu) => [menu.path.replace(/^\/+|\/+$/g, ''), menu.name]),
  );
  const categoryOf = (item: HomeContentItem): string => {
    const segment =
      (item.siteNodePath ?? '').replace(/^\/+|\/+$/g, '').split('/')[0] ?? '';
    return menuNameByPath.get(segment) ?? '콘텐츠';
  };
  const notices = contents.filter((item) =>
    (item.siteNodePath ?? '').replace(/^\/+/, '').startsWith('menu2'),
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
    const menu = quickMenus.find((item) => item.name.trim() === name);
    if (!menu) return '/contents';
    return menu.path.startsWith('/') ? menu.path : `/${menu.path}`;
  };
  const homeFeatures =
    params.features.length > 0
      ? params.features.map((feature) => ({
          title: feature.title,
          description: feature.description,
          slug: '',
          fallbackMenu: '',
          linkLabel: feature.label || '자세히 보기',
          href: feature.href ?? '',
        }))
      : FEATURES.map((feature) => ({ ...feature, href: '' }));
  const hrefForSlug = (slug: string, fallbackMenu: string): string => {
    const item = contents.find((content) => content.slug === slug);
    if (item) return buildPublishedContentListHref(item);
    return withPublicPathSuffix(menuPathByName(fallbackMenu));
  };
  const bindingHref = (href: string): string =>
    href.startsWith('/') ? withPublicPathSuffix(href) : href;
  const primaryCta = {
    label: params.ctaLabel || '처음 시작하기',
    href:
      params.ctaLabel && params.ctaHref
        ? bindingHref(params.ctaHref)
        : hrefForSlug('getting-started', '가이드'),
  };
  const secondaryCta = {
    label: params.secondaryLabel || 'SUNSET CMS 소개',
    href:
      params.secondaryLabel && params.secondaryHref
        ? bindingHref(params.secondaryHref)
        : hrefForSlug('about-sunset-cms', '소개'),
  };
  const featureHref = (feature: (typeof homeFeatures)[number]): string => {
    if (feature.href) {
      return feature.href.startsWith('/')
        ? withPublicPathSuffix(feature.href)
        : feature.href;
    }
    if (feature.slug) return hrefForSlug(feature.slug, feature.fallbackMenu);
    return withPublicPathSuffix('/search');
  };

  const sections = new Map<string, ReactNode>([
    [
      'hero',
      <section key="hero" className="pt-4 sm:pt-10">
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
              <li>기본 템플릿 5종</li>
              <li>결재 발행·리비전 이력</li>
              <li>GEO 점수·AI 인용 추적</li>
            </ul>
          </div>
          <aside className="min-w-0" aria-label="최신 소식">
            {params.heroImageUrl ? (
              // 운영자 지정 히어로 이미지(next/image 도메인 제한 회피)
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={params.heroImageUrl}
                alt=""
                className="mb-6 aspect-[4/3] w-full rounded-lg object-cover"
              />
            ) : null}
            <div className="border-border flex items-center justify-between gap-3 border-b pb-3">
              <h2 className="text-foreground text-sm font-semibold tracking-tight">
                최신 소식
              </h2>
              <Link
                href={withPublicPathSuffix('/contents')}
                className="text-primary inline-flex min-h-11 shrink-0 items-center text-sm font-medium underline-offset-4 hover:underline"
              >
                전체 보기
              </Link>
            </div>
            {noticeList.length > 0 ? (
              <ul>
                {noticeList.map((item) => (
                  <li key={item.id} className="border-border border-b">
                    <Link
                      href={buildPublishedContentListHref(item)}
                      className="group block min-h-11 py-4"
                    >
                      <span
                        className="text-foreground block leading-snug font-medium break-keep group-hover:underline group-hover:underline-offset-4"
                        title={item.title}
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
                  ? '최신 소식을 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.'
                  : '게시된 소식이 아직 없습니다. 공지사항에서 새 소식을 확인하세요.'}
              </p>
            )}
            <Link
              href={withPublicPathSuffix(menuPathByName('공지사항'))}
              className="text-foreground hover:text-primary mt-4 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4 transition-colors"
            >
              공지사항 바로가기
            </Link>
          </aside>
        </div>
      </section>,
    ],
    [
      'quickMenu',
      <section key="quickMenu" aria-label="빠른 메뉴">
        <ul className="border-border border-t">
          {quickMenus.map((menu) => (
            <li key={menu.id} className="border-border border-b">
              <Link
                href={withPublicPathSuffix(
                  menu.path.startsWith('/') ? menu.path : `/${menu.path}`,
                )}
                className="group flex min-h-11 flex-col gap-1 py-5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-10"
              >
                <span className="text-foreground shrink-0 text-xl font-semibold tracking-tight group-hover:underline group-hover:underline-offset-4 sm:text-2xl">
                  {menu.name}
                </span>
                <span className="text-muted-foreground text-sm leading-relaxed break-keep sm:max-w-md sm:text-right sm:text-base">
                  {MENU_DESCRIPTIONS[menu.name.trim()] ??
                    '게시된 콘텐츠를 확인하세요.'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>,
    ],
    [
      'latest',
      <section key="latest">
        <SectionHeader
          title="최신 콘텐츠"
          description="최근에 발행된 안내와 공지를 한눈에 확인하세요."
          href="/contents"
          linkLabel="전체 보기"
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
              />
            ))}
          </div>
        ) : (
          !error && (
            <p className="border-border text-muted-foreground border-b px-6 py-16 text-center">
              게시된 콘텐츠가 없습니다.
            </p>
          )
        )}
      </section>,
    ],
    [
      'features',
      <section key="features">
        <SectionHeader
          title="이렇게 운영합니다"
          description="작성에서 노출까지, 단계마다 필요한 도구가 준비되어 있습니다."
          href={menuPathByName('가이드')}
          linkLabel="가이드 보기"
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
              <Link
                href={featureHref(feature)}
                className="text-primary mt-auto inline-flex min-h-11 items-center pt-4 text-sm font-medium underline-offset-4 hover:underline"
              >
                {feature.linkLabel}
              </Link>
            </article>
          ))}
        </div>
      </section>,
    ],
    [
      'cta',
      <section
        key="cta"
        className="bg-[hsl(var(--sunset-ink))] px-6 py-12 text-white sm:px-12 sm:py-16"
      >
        <div className="grid items-center gap-8 lg:grid-cols-[1.3fr_0.7fr]">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-[0.14em] text-[hsl(var(--sunset-amber))] uppercase">
              Get started
            </p>
            <h2 className="mt-4 text-3xl leading-tight font-semibold tracking-tight break-keep sm:text-4xl">
              처음이신가요? 가이드부터 따라 해 보세요
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed break-keep text-white/70 sm:text-base">
              로그인부터 첫 발행까지 단계별로 안내합니다. 궁금한 점은 FAQ에서
              바로 확인할 수 있습니다.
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
              자주 묻는 질문
            </Link>
          </div>
        </div>
      </section>,
    ],
    [
      'stats',
      params.stats.length > 0 ? <StatBand stats={params.stats} /> : null,
    ],
  ]);
  const requested = params.sections?.filter((key) =>
    (HOME_SECTION_KEYS as readonly string[]).includes(key),
  );
  const order =
    requested && requested.length > 0
      ? [...new Set(requested)]
      : [...HOME_SECTION_KEYS];
  return (
    <div className="space-y-16 sm:space-y-24">
      {order.map((key) => (
        <div key={key} className="contents">
          {sections.get(key)}
        </div>
      ))}
    </div>
  );
}
