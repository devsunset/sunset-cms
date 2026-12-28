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

export function HomeScreen({ bindingParams }: ScreenProps) {
  const title = typeof bindingParams?.title === 'string' ? bindingParams.title : 'Sunset CMS';
  const { contents, hasContents, error } = useHomeScreenModel();

  return (
    <div className="space-y-8">
      <section className="py-12 text-center">
        <h1 className="break-keep text-3xl font-extrabold tracking-tight text-foreground">{title}</h1>
        <p className="mx-auto mt-2 max-w-2xl text-lg text-muted-foreground">
          최신 게시 콘텐츠를 확인하세요.
        </p>
        <div className="mt-5 flex justify-center">
          <Link
            href={withPublicPathSuffix('/search')}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-card px-5 text-sm font-semibold text-card-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            검색
          </Link>
        </div>
        {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
      </section>

      <section>
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-2xl font-semibold">최신 콘텐츠</h2>
          <Link
            href={withPublicPathSuffix('/contents')}
            className="text-sm text-primary hover:underline"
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
                  className="block h-full rounded-lg border border-border bg-card p-5 text-card-foreground transition-shadow hover:shadow-lg"
                >
                  <h3 className="line-clamp-2 text-lg font-semibold" title={item.title}>{item.title}</h3>
                  {item.summary ? (
                    <p
                      className="mt-2 line-clamp-3 text-sm text-muted-foreground"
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
            <p className="py-12 text-center text-muted-foreground">게시된 콘텐츠가 없습니다.</p>
          )
        )}
      </section>
    </div>
  );
}
