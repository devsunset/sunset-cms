import Link from 'next/link';

import { withPublicPathSuffix } from '../../../lib/public-path-suffix';
import { buildPublishedContentListHref } from '../../../lib/published-content-href';
import type { ScreenProps } from '../../../types';
import { useHomeScreenModel } from '../hooks/use-home-screen-model';

/** 공개 화면 날짜: YYYY.MM.DD (초·ISO 원문 노출 금지). */
function formatHomeDate(input: string | null | undefined): string {
  if (!input) return '';
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}

/** 기본 공개 메뉴 안내(최초 등록 기준선 시드와 동일 구성). */
const HOME_MENUS = [
  { href: '/menu1', name: '소개', description: 'SUNSET CMS의 기능과 이용 순서를 안내합니다.' },
  { href: '/menu2', name: '공지사항', description: '운영 정책과 변경 사항을 게시합니다.' },
  { href: '/menu3', name: '가이드', description: '로그인부터 발행까지 단계별 사용법입니다.' },
  { href: '/menu4', name: 'FAQ', description: '자주 묻는 질문과 답변을 모았습니다.' },
  { href: '/menu5', name: '자료실', description: '서식과 운영 문서를 확인할 수 있습니다.' },
] as const;

export function HomeScreen({ bindingParams }: ScreenProps) {
  const title = typeof bindingParams?.title === 'string' ? bindingParams.title : 'Sunset CMS';
  const { contents, hasContents, error } = useHomeScreenModel();

  return (
    <div className="space-y-10">
      <section className="rounded-2xl border border-amber-400/30 bg-[hsl(var(--sunset-ink))] px-6 py-12 text-center text-amber-50 shadow-md">
        <h1 className="break-keep text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        <p className="mx-auto mt-3 max-w-2xl break-keep text-base text-amber-100/90 sm:text-lg">
          작성부터 결재, 발행, 검색·AI 노출까지 — 콘텐츠 운영의 전 과정을 하나의 흐름으로 관리합니다.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href={withPublicPathSuffix('/menu3/getting-started')}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-amber-400 px-5 text-sm font-semibold text-[hsl(var(--sunset-ink))] shadow-sm transition-colors hover:bg-amber-300"
          >
            처음 시작하기
          </Link>
          <Link
            href={withPublicPathSuffix('/search')}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-amber-300/50 px-5 text-sm font-semibold text-amber-50 transition-colors hover:bg-white/10"
          >
            검색
          </Link>
        </div>
        {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
      </section>

      <section aria-label="메뉴 안내">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {HOME_MENUS.map((menu) => (
            <Link
              key={menu.href}
              href={withPublicPathSuffix(menu.href)}
              className="group block h-full rounded-xl border border-border bg-card p-5 text-card-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
            >
              <h2 className="text-lg font-bold group-hover:text-primary">{menu.name}</h2>
              <p className="mt-1.5 break-keep text-sm leading-relaxed text-muted-foreground">
                {menu.description}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-6 flex items-center justify-between border-b-2 border-primary/60 pb-3">
          <h2 className="text-2xl font-bold tracking-tight">최신 콘텐츠</h2>
          <Link
            href={withPublicPathSuffix('/contents')}
            className="shrink-0 text-sm font-medium text-primary hover:underline"
          >
            전체 보기
          </Link>
        </div>
        {hasContents ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {contents.map((item) => {
              const date = formatHomeDate(item.publishedAt ?? item.createdAt);
              return (
                <Link
                  key={item.id}
                  href={buildPublishedContentListHref(item)}
                  className="block h-full rounded-xl border border-border bg-card p-5 text-card-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
                >
                  <h3 className="line-clamp-2 break-keep text-lg font-semibold" title={item.title}>
                    {item.title}
                  </h3>
                  {item.summary ? (
                    <p
                      className="mt-2 line-clamp-3 break-keep text-sm leading-relaxed text-muted-foreground"
                      title={item.summary}
                    >
                      {item.summary}
                    </p>
                  ) : null}
                  {date ? <p className="mt-3 text-xs text-muted-foreground">{date}</p> : null}
                </Link>
              );
            })}
          </div>
        ) : (
          !error && (
            <p className="rounded-xl border border-dashed border-border py-12 text-center text-muted-foreground">
              게시된 콘텐츠가 없습니다.
            </p>
          )
        )}
      </section>
    </div>
  );
}
