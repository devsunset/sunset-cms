'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

import { searchContents } from '../services/search';
import type { SearchItem, SearchResult } from '../types/Search';

import { withPublicPathSuffix } from '@sunset/cms-pages';
import { Button, Input } from '@sunset/ui';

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
const SUGGESTED_SEARCHES = ['처음 시작하기', '템플릿', '발행 절차', '공지사항', 'GEO 점수'];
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
    <div className="space-y-8">
      <header className="sunset-hero relative overflow-hidden rounded-3xl bg-[hsl(var(--sunset-ink))] px-6 py-8 text-amber-50 shadow-md sm:px-10 sm:py-10">
        <nav aria-label="현재 위치" className="relative flex items-center gap-1.5 text-sm text-amber-100/70">
          <Link href="/" className="inline-flex min-h-11 shrink-0 items-center transition-colors hover:text-amber-300">
            홈
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="font-semibold text-amber-200">
            통합검색
          </span>
        </nav>
        <h1 className="relative mt-1 break-keep text-3xl font-extrabold tracking-tight sm:text-4xl">
          통합검색
        </h1>
        <p className="relative mt-2 break-keep text-sm leading-relaxed text-amber-100/80 sm:text-base">
          게시된 모든 안내와 공지를 제목과 본문으로 한 번에 찾으세요.
        </p>
        <form onSubmit={handleSearch} role="search" className="relative mt-6 flex w-full max-w-2xl items-center gap-2">
          <div className="min-w-0 flex-1">
            <Input
              type="text"
              placeholder="예: 처음 시작하기, 템플릿, 발행 절차"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              className="h-12 w-full rounded-full border-amber-200/40 bg-white/95 px-5 text-base text-slate-900"
              clearAriaLabel="검색어 지우기"
              aria-label="검색어"
            />
          </div>
          <Button type="submit" disabled={loading} className="h-12 shrink-0 rounded-full px-6 text-[15px] font-bold">
            {loading ? '검색 중' : '검색'}
          </Button>
        </form>
      </header>

      {!result && !loading && (
        <section aria-label="검색 안내" className="space-y-4">
          <div>
            <h2 className="text-sm font-semibold">추천 검색어</h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {SUGGESTED_SEARCHES.map((term) => (
                <li key={term}>
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-4 text-sm font-medium shadow-sm transition-colors hover:border-primary/50 hover:text-primary"
                    onClick={() => void runSearch(term)}
                  >
                    {term}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-sm text-muted-foreground">
            찾으시는 안내의 핵심 단어를 입력해 보세요. 예를 들어 가이드 제목, 템플릿 이름,
            공지 주제를 입력하면 관련 콘텐츠를 찾아드립니다.
          </p>
          {recentSearches.length > 0 && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-semibold">최근 검색어</h2>
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center text-xs text-muted-foreground hover:text-foreground"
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
                      className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-4 text-sm shadow-sm transition-colors hover:border-primary/50 hover:text-primary"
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
          <p className="text-sm text-muted-foreground">
            <span className="font-bold text-foreground">&quot;{submitted}&quot;</span> 검색 결과{' '}
            <span className="font-bold text-foreground">{total}건</span>
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item: SearchItem, idx: number) => {
              const title = item.title ? String(item.title) : '(제목 없음)';
              const path = contentPathFromSearchItem(item);
              const body = item.body ? stripHtml(String(item.body)) : '';
              const card = (
                <>
                  <span className="inline-flex w-fit rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-foreground">
                    검색 결과
                  </span>
                  <h2 className="mt-3 line-clamp-2 break-keep text-lg font-bold leading-snug group-hover:text-primary" title={title}>
                    {title}
                  </h2>
                  {body ? (
                    <p className="mt-2 line-clamp-3 break-keep text-sm leading-relaxed text-muted-foreground" title={body}>
                      {body}
                    </p>
                  ) : null}
                  <span className="mt-auto flex items-center justify-end pt-4 text-xs font-semibold text-primary">
                    자세히 보기 <span aria-hidden="true">&rarr;</span>
                  </span>
                </>
              );
              const cardClass =
                'group flex h-full min-w-0 flex-col rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md';
              return path === null ? (
                <article key={String(item.id ?? idx)} className={cardClass}>
                  {card}
                </article>
              ) : (
                <Link key={String(item.id ?? idx)} href={path} className={cardClass}>
                  {card}
                </Link>
              );
            })}
          </div>
          {hasMore && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={loadMore} disabled={loading} className="h-11 rounded-full px-6">
                {loading ? '불러오는 중...' : '더 보기'}
              </Button>
            </div>
          )}
        </>
      )}

      {showEmpty && (
        <div className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-14 text-center">
          <p className="font-semibold">&quot;{submitted}&quot;에 대한 검색 결과가 없습니다.</p>
          <p className="mt-2 text-sm text-muted-foreground">
            검색어를 줄이거나 다른 표현으로 다시 검색해 보세요.
          </p>
          <Link
            href={withPublicPathSuffix('/contents')}
            className="mt-5 inline-flex h-11 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-semibold shadow-sm transition-colors hover:border-primary/50 hover:text-primary"
          >
            전체 콘텐츠 보기
          </Link>
        </div>
      )}
    </div>
  );
}
