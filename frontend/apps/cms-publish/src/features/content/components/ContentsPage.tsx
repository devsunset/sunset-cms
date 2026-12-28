import Link from 'next/link';

import { contentSummary, formatPublicDate } from '../lib/content-summary';
import { getPublishedContents } from '../services/content';

import { buildPublishedContentListHref } from '@sunset/cms-pages';
import { Card, CardContent, CardHeader, CardTitle } from '@sunset/ui';

export default async function ContentsPage() {
  const { contents, error } = await getPublishedContents(0, 50);
  const hasContents = contents.length > 0;
  const showEmpty = !error && !hasContents;

  return (
    <div className="space-y-6">
      <h1 className="break-keep text-3xl font-extrabold tracking-tight">전체 콘텐츠</h1>

      {error && (
        <p className="rounded-md bg-destructive/10 py-2 text-center text-sm text-destructive">
          {error}
        </p>
      )}

      {hasContents && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {contents.map((c) => {
            const href = buildPublishedContentListHref(c);
            const summary = contentSummary(c.metadata);
            const date = formatPublicDate(c.publishedAt ?? c.createdAt);
            return (
              <Link key={c.id} href={href} className="block h-full">
                <Card className="h-full rounded-lg transition-shadow hover:shadow-lg">
                  <CardHeader className="p-5 pb-2">
                    <CardTitle className="line-clamp-2 text-lg" title={c.title}>{c.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="p-5 pt-0">
                    {summary ? (
                      <p className="line-clamp-3 text-sm text-muted-foreground" title={summary}>{summary}</p>
                    ) : null}
                    {date ? <p className="mt-3 text-xs text-muted-foreground">{date}</p> : null}
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {showEmpty && (
        <p className="py-12 text-center text-muted-foreground">게시된 콘텐츠가 없습니다.</p>
      )}
    </div>
  );
}
