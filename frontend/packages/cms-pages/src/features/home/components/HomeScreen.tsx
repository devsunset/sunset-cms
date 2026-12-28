import type { ReactNode } from 'react';
import Link from 'next/link';

import { withPublicPathSuffix } from '../../../lib/public-path-suffix';
import { buildPublishedContentListHref } from '../../../lib/published-content-href';
import type { ScreenProps } from '../../../types';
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

function menuIcon(name: string): ReactNode {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'h-6 w-6',
    'aria-hidden': true,
    focusable: false,
  };
  switch (name.trim()) {
    case '소개':
      return (
        <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><circle cx="12" cy="8" r="0.5" fill="currentColor" /></svg>
      );
    case '공지사항':
      return (
        <svg {...common}><path d="M3 11v3l4 1 2 5h2l-2-5 9 3V6L7 10H3z" /><path d="M18 9a4 4 0 0 1 0 6" /></svg>
      );
    case '가이드':
      return (
        <svg {...common}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></svg>
      );
    case 'FAQ':
      return (
        <svg {...common}><path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.6A8.5 8.5 0 1 1 21 11.5z" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.7" /><circle cx="12" cy="17" r="0.5" fill="currentColor" /></svg>
      );
    case '자료실':
      return (
        <svg {...common}><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" /></svg>
      );
    default:
      return (
        <svg {...common}><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M4 10h16" /></svg>
      );
  }
}

const FEATURES = [
  {
    title: '템플릿으로 빠르게 작성',
    description: '기본 글·일반 페이지·공지·FAQ·가이드, 목적에 맞는 서식으로 바로 시작합니다.',
    slug: 'writing-with-templates',
    fallbackMenu: '가이드',
    linkLabel: '템플릿 안내 보기',
  },
  {
    title: '결재를 거친 발행',
    description: '작성한 콘텐츠는 결재 승인을 거쳐 발행되고, 수정은 새 리비전으로 이력이 남습니다.',
    slug: 'getting-started',
    fallbackMenu: '가이드',
    linkLabel: '발행 절차 보기',
  },
  {
    title: '검색·AI 노출 최적화',
    description: 'SEO 설명, AI 요약, FAQ 구조화 데이터로 검색과 AI 인용 가능성을 높입니다.',
    slug: 'about-sunset-cms',
    fallbackMenu: '소개',
    linkLabel: '소개에서 확인하기',
  },
  {
    title: '통합검색으로 한 번에',
    description: '게시된 모든 콘텐츠를 제목과 본문으로 검색해 필요한 안내를 바로 찾습니다.',
    slug: '',
    fallbackMenu: '',
    linkLabel: '지금 검색하기',
  },
] as const;

function SectionHeader({
  title,
  description,
  href,
  linkLabel,
}: Readonly<{ title: string; description?: string; href: string; linkLabel: string }>) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="break-keep text-2xl font-extrabold tracking-tight text-foreground sm:text-[28px]">
          {title}
        </h2>
        {description ? (
          <p className="mt-1.5 break-keep text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      <Link
        href={withPublicPathSuffix(href)}
        className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground shadow-sm transition-colors hover:border-primary/50 hover:text-primary"
      >
        {linkLabel}
        <span aria-hidden="true">&rarr;</span>
      </Link>
    </div>
  );
}

export function HomeScreen({ bindingParams }: ScreenProps) {
  const title = typeof bindingParams?.title === 'string' ? bindingParams.title : 'SUNSET CMS';
  const { contents, menus, hasContents, error } = useHomeScreenModel();
  const quickMenus = menus.length > 0 ? menus : [...FALLBACK_MENUS];
  const menuNameByPath = new Map(
    quickMenus.map((menu) => [menu.path.replace(/^\/+|\/+$/g, ''), menu.name]),
  );
  const categoryOf = (item: HomeContentItem): string => {
    const segment = (item.siteNodePath ?? '').replace(/^\/+|\/+$/g, '').split('/')[0] ?? '';
    return menuNameByPath.get(segment) ?? '콘텐츠';
  };
  const notices = contents.filter(
    (item) => (item.siteNodePath ?? '').replace(/^\/+/, '').startsWith('menu2'),
  );
  const noticeList = [
    ...notices,
    ...contents.filter((item) => !notices.some((notice) => notice.id === item.id)),
  ].slice(0, 4);
  // 소식 패널과 최신 카드가 같은 글을 두 번 보여 주지 않게 한다.
  // 제외 후 카드가 너무 적어지면(초기 데이터) 전체에서 채운다.
  const restContents = contents.filter(
    (item) => !noticeList.some((notice) => notice.id === item.id),
  );
  const latestCards = (restContents.length >= 3 ? restContents : contents).slice(0, 6);

  // CTA·기능 링크는 실데이터(콘텐츠 슬러그·메뉴 경로)에서 찾고,
  // 없을 때만 같은 이름의 메뉴, 그래도 없으면 전체 콘텐츠로 보낸다.
  const menuPathByName = (name: string): string => {
    const menu = quickMenus.find((item) => item.name.trim() === name);
    if (!menu) return '/contents';
    return menu.path.startsWith('/') ? menu.path : `/${menu.path}`;
  };
  const hrefForSlug = (slug: string, fallbackMenu: string): string => {
    const item = contents.find((content) => content.slug === slug);
    if (item) return buildPublishedContentListHref(item);
    return withPublicPathSuffix(menuPathByName(fallbackMenu));
  };

  return (
    <div className="space-y-12 sm:space-y-16">
      {/* 히어로: 핵심 가치 + 최신 소식 패널 */}
      <section className="sunset-hero relative overflow-hidden rounded-3xl bg-[hsl(var(--sunset-ink))] text-amber-50 shadow-lg">
        <div className="relative grid gap-10 px-6 py-10 sm:px-10 sm:py-14 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:px-14">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 rounded-full border border-amber-300/40 bg-white/5 px-3 py-1 text-xs font-semibold tracking-wide text-amber-200">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
              콘텐츠 운영 플랫폼
            </p>
            <h1 className="mt-5 break-keep text-4xl font-extrabold leading-[1.15] tracking-tight sm:text-5xl">
              {title}
              <span className="mt-2 block text-[0.62em] font-bold leading-snug text-amber-100/90">
                작성부터 결재, 발행, 검색·AI 노출까지
                <br className="hidden sm:block" /> 하나의 흐름으로 관리하세요
              </span>
            </h1>
            <p className="mt-4 max-w-xl break-keep text-base leading-relaxed text-amber-100/80">
              템플릿으로 빠르게 작성하고, 결재를 거쳐 발행하고, 구조화 데이터로
              검색과 AI가 정확히 인용하게 만듭니다.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href={hrefForSlug('getting-started', '가이드')}
                className="inline-flex h-12 items-center justify-center rounded-full bg-amber-400 px-6 text-[15px] font-bold text-[hsl(var(--sunset-ink))] shadow-md transition-colors hover:bg-amber-300"
              >
                처음 시작하기
              </Link>
              <Link
                href={hrefForSlug('about-sunset-cms', '소개')}
                className="inline-flex h-12 items-center justify-center rounded-full border border-amber-200/50 px-6 text-[15px] font-semibold text-amber-50 transition-colors hover:bg-white/10"
              >
                SUNSET CMS 소개
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-amber-100/75">
              <li>기본 템플릿 5종</li>
              <li>결재 발행·리비전 이력</li>
              <li>GEO 점수·AI 인용 추적</li>
            </ul>
          </div>
          <div className="min-w-0 rounded-2xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur-sm sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold">최신 소식</h2>
              <Link
                href={withPublicPathSuffix('/contents')}
                className="inline-flex min-h-11 shrink-0 items-center text-sm font-medium text-amber-300 hover:underline"
              >
                전체 보기
              </Link>
            </div>
            {noticeList.length > 0 ? (
              <ul className="mt-4 divide-y divide-white/10">
                {noticeList.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={buildPublishedContentListHref(item)}
                      className="group flex min-h-11 items-center justify-between gap-4 py-3"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold group-hover:text-amber-300" title={item.title}>
                          {item.title}
                        </span>
                        <span className="mt-0.5 block text-xs text-amber-100/60">
                          {categoryOf(item)}
                          {formatHomeDate(item.publishedAt ?? item.createdAt)
                            ? ` · ${formatHomeDate(item.publishedAt ?? item.createdAt)}`
                            : ''}
                        </span>
                      </span>
                      <span aria-hidden="true" className="shrink-0 text-amber-300 transition-transform group-hover:translate-x-0.5">
                        &rarr;
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 break-keep text-sm leading-relaxed text-amber-100/70">
                {error
                  ? '최신 소식을 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.'
                  : '게시된 소식이 아직 없습니다. 공지사항에서 새 소식을 확인하세요.'}
              </p>
            )}
            <Link
              href={withPublicPathSuffix(menuPathByName('공지사항'))}
              className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-xl bg-white/10 text-sm font-semibold transition-colors hover:bg-white/15"
            >
              공지사항 바로가기
            </Link>
          </div>
        </div>
      </section>

      {/* 빠른 메뉴 타일: 실제 상단 메뉴 데이터 */}
      <section aria-label="빠른 메뉴">
        <div className="flex flex-wrap gap-3 sm:gap-4">
          {quickMenus.map((menu) => (
            <Link
              key={menu.id}
              href={withPublicPathSuffix(menu.path.startsWith('/') ? menu.path : `/${menu.path}`)}
              className="group flex min-w-0 flex-1 basis-[calc(50%-0.375rem)] flex-col rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md sm:basis-[calc(33.333%-0.667rem)] lg:basis-0"
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                {menuIcon(menu.name)}
              </span>
              <span className="mt-4 flex items-center gap-1 text-lg font-bold">
                {menu.name}
                <span aria-hidden="true" className="text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary">
                  &rarr;
                </span>
              </span>
              <span className="mt-1.5 break-keep text-sm leading-relaxed text-muted-foreground">
                {MENU_DESCRIPTIONS[menu.name.trim()] ?? '게시된 콘텐츠를 확인하세요.'}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 최신 콘텐츠 */}
      <section>
        <SectionHeader
          title="최신 콘텐츠"
          description="최근에 발행된 안내와 공지를 한눈에 확인하세요."
          href="/contents"
          linkLabel="전체 보기"
        />
        {error ? (
          <p className="rounded-xl bg-destructive/10 px-4 py-3 text-center text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {hasContents ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {latestCards.map((item) => {
              const date = formatHomeDate(item.publishedAt ?? item.createdAt);
              return (
                <Link
                  key={item.id}
                  href={buildPublishedContentListHref(item)}
                  className="group flex h-full min-w-0 flex-col rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
                >
                  <span className="inline-flex w-fit rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-foreground">
                    {categoryOf(item)}
                  </span>
                  <h3 className="mt-3 line-clamp-2 break-keep text-lg font-bold leading-snug group-hover:text-primary" title={item.title}>
                    {item.title}
                  </h3>
                  {item.summary ? (
                    <p className="mt-2 line-clamp-3 break-keep text-sm leading-relaxed text-muted-foreground" title={item.summary}>
                      {item.summary}
                    </p>
                  ) : null}
                  <span className="mt-auto flex items-center justify-between pt-4 text-xs text-muted-foreground">
                    <span>{date}</span>
                    <span className="font-semibold text-primary">
                      자세히 보기 <span aria-hidden="true">&rarr;</span>
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        ) : (
          !error && (
            <p className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-14 text-center text-muted-foreground">
              게시된 콘텐츠가 없습니다.
            </p>
          )
        )}
      </section>

      {/* 핵심 기능 */}
      <section>
        <SectionHeader
          title="이렇게 운영합니다"
          description="작성에서 노출까지, 단계마다 필요한 도구가 준비되어 있습니다."
          href={menuPathByName('가이드')}
          linkLabel="가이드 보기"
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature, index) => (
            <article
              key={feature.title}
              className="flex h-full min-w-0 flex-col rounded-2xl border border-border bg-card p-6 shadow-sm"
            >
              <span className="text-sm font-extrabold tracking-widest text-primary">
                {String(index + 1).padStart(2, '0')}
              </span>
              <h3 className="mt-3 break-keep text-lg font-bold leading-snug">{feature.title}</h3>
              <p className="mt-2 break-keep text-sm leading-relaxed text-muted-foreground">
                {feature.description}
              </p>
              <Link
                href={
                  feature.slug
                    ? hrefForSlug(feature.slug, feature.fallbackMenu)
                    : withPublicPathSuffix('/search')
                }
                className="mt-auto inline-flex min-h-11 items-center gap-1 pt-5 text-sm font-semibold text-primary hover:underline"
              >
                {feature.linkLabel}
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* 하단 CTA */}
      <section className="sunset-hero relative overflow-hidden rounded-3xl bg-[hsl(var(--sunset-ink))] px-6 py-10 text-center text-amber-50 shadow-lg sm:px-10 sm:py-12">
        <h2 className="relative break-keep text-2xl font-extrabold tracking-tight sm:text-3xl">
          처음이신가요? 가이드부터 따라 해 보세요
        </h2>
        <p className="relative mx-auto mt-3 max-w-xl break-keep text-sm leading-relaxed text-amber-100/80 sm:text-base">
          로그인부터 첫 발행까지 단계별로 안내합니다. 궁금한 점은 FAQ에서 바로 확인할 수 있습니다.
        </p>
        <div className="relative mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href={hrefForSlug('getting-started', '가이드')}
            className="inline-flex h-12 items-center justify-center rounded-full bg-amber-400 px-6 text-[15px] font-bold text-[hsl(var(--sunset-ink))] shadow-md transition-colors hover:bg-amber-300"
          >
            처음 시작하기
          </Link>
          <Link
            href={hrefForSlug('faq', 'FAQ')}
            className="inline-flex h-12 items-center justify-center rounded-full border border-amber-200/50 px-6 text-[15px] font-semibold text-amber-50 transition-colors hover:bg-white/10"
          >
            자주 묻는 질문
          </Link>
        </div>
      </section>
    </div>
  );
}
