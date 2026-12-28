import Link from 'next/link';

import { buildPathPrefixContentHref } from '../../../lib/build-path-prefix-content-href';
import { formatPublicDate } from '../../../lib/format-public-date';
import { withPublicPathSuffix } from '../../../lib/public-path-suffix';
import type { DefaultContentItem } from '../types/default.types';

const MENU_DESCRIPTIONS: Record<string, string> = {
  소개: 'SUNSET CMS의 기능과 이용 순서를 안내합니다.',
  공지사항: '운영 정책과 변경 사항을 게시합니다.',
  가이드: '로그인부터 발행까지 단계별 사용법입니다.',
  FAQ: '자주 묻는 질문과 답변을 모았습니다.',
  자료실: '서식과 운영 문서를 확인할 수 있습니다.',
};

/**
 * 메뉴 목록 화면 공통 골격(소개·공지사항·가이드·FAQ·자료실·기본).
 * 상단 밴드에 현재 위치·제목·설명을 두고, 본문은 날짜가 오른쪽에 정렬된
 * 게시판형 목록으로 보여 준다.
 */
export function NodeContentsList({
  path,
  title,
  total,
  listError,
  contents,
}: Readonly<{
  path: string;
  title: string;
  total: number;
  listError?: string;
  contents: readonly DefaultContentItem[];
}>) {
  const description = MENU_DESCRIPTIONS[title.trim()];
  return (
    <section className="mx-auto w-full max-w-4xl">
      <header className="sunset-hero relative overflow-hidden rounded-3xl bg-[hsl(var(--sunset-ink))] px-6 py-8 text-amber-50 shadow-md sm:px-10 sm:py-10">
        <nav aria-label="현재 위치" className="relative flex items-center gap-1.5 text-sm text-amber-100/70">
          <Link href="/" className="shrink-0 transition-colors hover:text-amber-300">
            홈
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="min-w-0 truncate font-semibold text-amber-200">
            {title}
          </span>
        </nav>
        <h1 className="relative mt-3 break-keep text-3xl font-extrabold tracking-tight sm:text-4xl">
          {title}
        </h1>
        {description ? (
          <p className="relative mt-2 break-keep text-sm leading-relaxed text-amber-100/80 sm:text-base">
            {description}
          </p>
        ) : null}
      </header>

      <div className="mt-6 flex items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          게시된 콘텐츠 <span className="font-bold text-foreground">{total}건</span>
        </p>
        <Link
          href={withPublicPathSuffix('/search')}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-card px-3.5 py-1.5 text-sm font-semibold shadow-sm transition-colors hover:border-primary/50 hover:text-primary"
        >
          통합검색
          <span aria-hidden="true">&rarr;</span>
        </Link>
      </div>

      {listError ? (
        <p className="mt-4 rounded-xl bg-destructive/10 px-4 py-3 text-center text-sm text-destructive">
          {listError}
        </p>
      ) : null}

      {contents.length > 0 ? (
        <ul className="mt-4 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          {contents.map((item, index) => (
            <li key={item.id} className="group transition-colors hover:bg-accent/40">
              <Link
                href={buildPathPrefixContentHref(path, item.slug)}
                className="flex items-center gap-4 px-5 py-4 sm:px-6"
              >
                <span className="hidden w-8 shrink-0 text-center text-sm font-bold text-muted-foreground sm:block">
                  {total - index}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-keep text-base font-semibold leading-snug group-hover:text-primary">
                    {item.title}
                  </span>
                </span>
                <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                  {formatPublicDate(item.createdAt)}
                </span>
                <span
                  aria-hidden="true"
                  className="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                >
                  &rarr;
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed border-border bg-card/60 px-6 py-14 text-center">
          <p className="text-muted-foreground">아직 게시된 콘텐츠가 없습니다.</p>
          <Link
            href="/"
            className="mt-4 inline-flex h-10 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold shadow-sm transition-colors hover:border-primary/50 hover:text-primary"
          >
            홈으로 이동
          </Link>
        </div>
      )}
    </section>
  );
}
