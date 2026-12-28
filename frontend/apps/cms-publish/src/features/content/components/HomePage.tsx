import Link from 'next/link';

import { contentSummary, formatPublicDate } from '../lib/content-summary';
import { getLatestContents } from '../services/content';

import { buildPublishedContentListHref, withPublicPathSuffix } from '@sunset/cms-pages';
import { Card, CardContent, CardHeader, CardTitle } from '@sunset/ui';

export default async function HomePage() {
  const { contents, error } = await getLatestContents(6);
  const hasContents = contents.length > 0;
  const showEmpty = !error && !hasContents;

  return (
    <div className="space-y-8">
      <section className="py-12 text-center">
        <h1 className="break-keep text-3xl font-extrabold tracking-tight">
          Sunset CMS
        </h1>
        <p className="mx-auto max-w-2xl text-lg text-muted-foreground">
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

        {error && (
          <p className="rounded-md bg-destructive/10 py-2 text-center text-sm text-destructive">
            {error}
          </p>
        )}

        {hasContents && (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {contents.map((c) => (
              <Link
                key={c.id}
                href={buildPublishedContentListHref(c)}
                className="block h-full"
              >
                <Card className="h-full rounded-lg transition-shadow hover:shadow-lg">
                  <CardHeader className="p-5 pb-2">
                    <CardTitle className="line-clamp-2 text-lg" title={c.title}>
                      {c.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-5 pt-0">
                    {contentSummary(c.metadata) ? (
                      <p
                        className="line-clamp-3 text-sm text-muted-foreground"
                        title={contentSummary(c.metadata) ?? undefined}
                      >
                        {contentSummary(c.metadata)}
                      </p>
                    ) : null}
                    {formatPublicDate(c.publishedAt ?? c.createdAt) ? (
                      <p className="mt-3 text-xs text-muted-foreground">
                        {formatPublicDate(c.publishedAt ?? c.createdAt)}
                      </p>
                    ) : null}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}

        {showEmpty && (
          <p className="py-12 text-center text-muted-foreground">
            게시된 콘텐츠가 없습니다.
          </p>
        )}
      </section>
    </div>
  );
}
