import Link from 'next/link';

import { contentCategory, contentSummary, formatPublicDate } from '../lib/content-summary';
import { getPublishedContents } from '../services/content';

import { buildPublishedContentListHref } from '@sunset/cms-pages';

/** 전체 콘텐츠: 홈 최신 카드와 같은 카드 규칙(칩·제목·요약·날짜·자세히 보기). */
export default async function ContentsPage() {
  const { contents, error } = await getPublishedContents(0, 50);
  const hasContents = contents.length > 0;
  const showEmpty = !error && !hasContents;

  return (
    <div className="space-y-8">
      <header className="sunset-hero relative overflow-hidden rounded-3xl bg-[hsl(var(--sunset-ink))] px-6 py-8 text-amber-50 shadow-md sm:px-10 sm:py-10">
        <nav aria-label="현재 위치" className="relative flex items-center gap-1.5 text-sm text-amber-100/70">
          <Link href="/" className="inline-flex min-h-11 shrink-0 items-center transition-colors hover:text-amber-300">
            홈
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="font-semibold text-amber-200">
            전체 콘텐츠
          </span>
        </nav>
        <h1 className="relative mt-1 break-keep text-3xl font-extrabold tracking-tight sm:text-4xl">전체 콘텐츠</h1>
        <p className="relative mt-2 break-keep text-sm leading-relaxed text-amber-100/80 sm:text-base">
          게시된 모든 안내와 공지를 최신순으로 확인하세요.
        </p>
      </header>

      {error && (
        <p className="rounded-xl bg-destructive/10 px-4 py-3 text-center text-sm text-destructive">
          {error}
        </p>
      )}

      {hasContents && (
        <>
          <p className="text-sm text-muted-foreground">
            게시된 콘텐츠 <span className="font-bold text-foreground">{contents.length}건</span>
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {contents.map((c) => {
              const href = buildPublishedContentListHref(c);
              const summary = contentSummary(c.metadata);
              const category = contentCategory(c.metadata);
              const date = formatPublicDate(c.publishedAt ?? c.createdAt);
              return (
                <Link
                  key={c.id}
                  href={href}
                  className="group flex h-full min-w-0 flex-col rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
                >
                  {category ? (
                    <span className="inline-flex w-fit rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-foreground">
                      {category}
                    </span>
                  ) : null}
                  <h2
                    className="mt-3 line-clamp-2 break-keep text-lg font-bold leading-snug group-hover:text-primary"
                    title={c.title}
                  >
                    {c.title}
                  </h2>
                  {summary ? (
                    <p className="mt-2 line-clamp-3 break-keep text-sm leading-relaxed text-muted-foreground" title={summary}>
                      {summary}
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
        </>
      )}

      {showEmpty && (
        <p className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-14 text-center text-muted-foreground">
          게시된 콘텐츠가 없습니다.
        </p>
      )}
    </div>
  );
}
