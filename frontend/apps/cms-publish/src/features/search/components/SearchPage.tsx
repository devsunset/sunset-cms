'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

import { searchContents } from '../services/search';
import type { SearchItem, SearchResult } from '../types/Search';

import { withPublicPathSuffix } from '@sunset/cms-pages';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
} from '@sunset/ui';

function stripHtml(text: string) {
  return text.replaceAll(/<[^>]*>/g, '');
}

/** ES hit의 slug만 문자열로 사용해 공개 경로 생성. */
function contentPathFromSearchItem(item: SearchItem): string | null {
  const slug = item.slug;
  if (typeof slug === 'string' && slug.length > 0) {
    return withPublicPathSuffix(`/contents/${encodeURIComponent(slug)}`);
  }
  return null;
}

const RECENT_SEARCHES_KEY = 'sunset:recent-searches';
const MAX_RECENT_SEARCHES = 8;

function loadRecentSearches(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  useEffect(() => {
    setRecentSearches(loadRecentSearches());
  }, []);

  const rememberSearch = (q: string) => {
    setRecentSearches((prev) => {
      const next = [q, ...prev.filter((v) => v !== q)].slice(0, MAX_RECENT_SEARCHES);
      try {
        window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // 저장 실패 시에도 검색은 동작해야 한다.
      }
      return next;
    });
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    try {
      window.localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // 무시
    }
  };

  const items = result?.items ?? [];
  const total = result?.total ?? 0;
  const hasMore = items.length < total;

  const runSearch = async (rawQuery: string) => {
    const q = rawQuery.trim();
    if (!q) return;
    setQuery(q);
    setLoading(true);
    setError(null);
    setSubmitted(q);
    setPage(0);
    rememberSearch(q);

    const { data, error: err } = await searchContents(q, 0);
    setLoading(false);
    setResult(data ?? null);
    setError(err ?? null);
  };

  useEffect(() => {
    // 헤더 검색 폼(/search?q=...)으로 들어오면 바로 검색을 실행한다.
    const initial = new URLSearchParams(window.location.search).get('q')?.trim();
    if (initial) {
      void runSearch(initial);
    }
    // 최초 진입 1회만 실행한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSearch(query);
  };

  const loadMore = async () => {
    if (!submitted) return;
    setLoading(true);
    setError(null);

    const { data, error: err } = await searchContents(submitted, page + 1);
    setLoading(false);
    if (data) {
      setResult((prev) =>
        prev
          ? {
              ...data,
              items: [...prev.items, ...(data.items ?? [])],
            }
          : data,
      );
      setPage((p) => p + 1);
    }
    if (err) setError(err);
  };

  const hasResult = result !== null;
  const showEmpty =
    submitted.length > 0 &&
    !loading &&
    hasResult &&
    items.length === 0 &&
    !error;

  const handleQueryChange = (value: string) => {
    setQuery(value);
    if (value.trim().length > 0) {
      return;
    }
    // 입력을 지우면 직전 검색 상태를 함께 초기화한다.
    setSubmitted('');
    setPage(0);
    setResult(null);
    setError(null);
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <h1 className="break-keep text-3xl font-extrabold tracking-tight">검색</h1>

      <form onSubmit={handleSearch} className="flex w-full items-center gap-2">
        <div className="min-w-0 flex-1">
          <Input
            type="text"
            placeholder="검색어 입력"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            className="w-full"
            clearAriaLabel="검색어 지우기"
          />
        </div>
        <Button type="submit" disabled={loading}>
          검색
        </Button>
      </form>

      {!result && !loading && (
        <section aria-label="검색 안내" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            찾으시는 주제의 핵심 단어를 입력해 보세요. 예를 들어 상품명, 제도명, 지역명을
            입력하면 관련 콘텐츠를 찾아드립니다.
          </p>
          {recentSearches.length > 0 && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-semibold">최근 검색어</h2>
                <button
                  type="button"
                  className="text-xs text-muted-foreground hover:text-foreground"
                  onClick={clearRecentSearches}
                >
                  전체 삭제
                </button>
              </div>
              <ul className="flex flex-wrap gap-2">
                {recentSearches.map((term) => (
                  <li key={term}>
                    <button
                      type="button"
                      className="rounded-full border border-border px-3 py-1.5 text-sm hover:bg-accent"
                      onClick={() => void runSearch(term)}
                    >
                      {term}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            무엇을 찾을지 정하지 못했다면{' '}
            <Link href={withPublicPathSuffix('/contents')} className="text-primary hover:underline">
              전체 콘텐츠
            </Link>
            에서 최신 글을 먼저 살펴보세요.
          </p>
        </section>
      )}

      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {result && (
        <>
          <p className="text-sm text-muted-foreground">검색 결과 {total}건</p>
          <div className="space-y-4">
            {items.map((item: SearchItem, idx: number) => (
              <Card
                key={String(item.id ?? idx)}
                className="rounded-lg transition-shadow hover:shadow-md"
              >
                <CardHeader className="p-5 pb-2">
                  <CardTitle
                    className="line-clamp-2 text-lg"
                    title={item.title ? String(item.title) : undefined}
                  >
                    {(() => {
                      const title = item.title
                        ? String(item.title)
                        : '(제목 없음)';
                      const path = contentPathFromSearchItem(item);
                      if (path === null) {
                        return title;
                      }
                      return (
                        <Link
                          href={path}
                          className="text-primary hover:underline"
                        >
                          {title}
                        </Link>
                      );
                    })()}
                  </CardTitle>
                </CardHeader>
                {item.body && (
                  <CardContent className="p-5 pt-0">
                    <p
                      className="line-clamp-3 text-sm text-muted-foreground"
                      title={stripHtml(String(item.body))}
                    >
                      {stripHtml(String(item.body))}
                    </p>
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
          {hasMore && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={loadMore} disabled={loading}>
                {loading ? '불러오는 중...' : '더 보기'}
              </Button>
            </div>
          )}
        </>
      )}

      {showEmpty && (
        <div className="py-12 text-center text-muted-foreground">
          <p>&quot;{submitted}&quot;에 대한 검색 결과가 없습니다.</p>
          <p className="mt-2 text-sm">
            검색어를 줄이거나 다른 표현으로 다시 검색해 보세요.
          </p>
        </div>
      )}
    </div>
  );
}
