'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

import { searchContents } from '../services/search';
import type { SearchItem, SearchResult } from '../types/search';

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
const SUGGESTED_SEARCHES = [
  '처음 시작하기',
  '템플릿',
  '발행 절차',
  '공지사항',
  'GEO 점수',
];
const MAX_RECENT_SEARCHES = 8;

function loadRecentSearches(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter(
          (v): v is string => typeof v === 'string' && v.trim().length > 0,
        )
      : [];
  } catch {
    return [];
  }
}

export function SearchPage() {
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
      const next = [q, ...prev.filter((v) => v !== q)].slice(
        0,
        MAX_RECENT_SEARCHES,
      );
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
    const initial = new URLSearchParams(window.location.search)
      .get('q')
      ?.trim();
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
    <div className="space-y-10">
      <header className="pt-2 sm:pt-4">
        <nav
          aria-label="현재 위치"
          className="text-muted-foreground flex items-center gap-1.5 text-sm"
        >
          <Link
            href="/"
            className="hover:text-foreground inline-flex min-h-11 shrink-0 items-center transition-colors"
          >
            홈
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="text-foreground font-medium">
            통합검색
          </span>
        </nav>
        <h1 className="text-foreground mt-2 text-3xl font-semibold tracking-tight break-keep sm:text-4xl">
          통합검색
        </h1>
        <p className="text-muted-foreground mt-3 max-w-2xl text-base leading-relaxed break-keep">
          게시된 모든 안내와 공지를 제목과 본문으로 한 번에 찾으세요.
        </p>
        <form
          onSubmit={handleSearch}
          role="search"
          className="mt-8 flex w-full max-w-2xl items-center gap-3"
        >
          <div className="min-w-0 flex-1">
            <Input
              type="text"
              placeholder="예: 처음 시작하기, 템플릿, 발행 절차"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              className="border-input bg-card text-foreground h-12 w-full rounded-full px-5 text-base shadow-none"
              clearAriaLabel="검색어 지우기"
              aria-label="검색어"
            />
          </div>
          <Button
            type="submit"
            disabled={loading}
            className="bg-foreground text-background hover:bg-primary hover:text-primary-foreground h-12 shrink-0 rounded-full px-7 text-[15px] font-medium"
          >
            {loading ? '검색 중' : '검색'}
          </Button>
        </form>
      </header>

      {!result && !loading && (
        <section aria-label="검색 안내" className="space-y-4">
          <div>
            <h2 className="text-muted-foreground text-sm font-medium">
              추천 검색어
            </h2>
            <ul className="mt-1 flex flex-wrap gap-x-5">
              {SUGGESTED_SEARCHES.map((term) => (
                <li key={term}>
                  <button
                    type="button"
                    className="text-foreground hover:text-primary inline-flex min-h-11 items-center text-[15px] font-medium underline-offset-4 transition-colors hover:underline"
                    onClick={() => void runSearch(term)}
                  >
                    {term}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-muted-foreground text-sm">
            찾으시는 안내의 핵심 단어를 입력해 보세요. 예를 들어 가이드 제목,
            템플릿 이름, 공지 주제를 입력하면 관련 콘텐츠를 찾아드립니다.
          </p>
          {recentSearches.length > 0 && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-muted-foreground text-sm font-medium">
                  최근 검색어
                </h2>
                <button
                  type="button"
                  className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center text-xs"
                  onClick={clearRecentSearches}
                >
                  전체 삭제
                </button>
              </div>
              <ul className="flex flex-wrap gap-x-5">
                {recentSearches.map((term) => (
                  <li key={term}>
                    <button
                      type="button"
                      className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center text-[15px] underline-offset-4 transition-colors hover:underline"
                      onClick={() => void runSearch(term)}
                    >
                      {term}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-muted-foreground text-sm">
            무엇을 찾을지 정하지 못했다면{' '}
            <Link
              href={withPublicPathSuffix('/contents')}
              className="text-primary hover:underline"
            >
              전체 콘텐츠
            </Link>
            에서 최신 글을 먼저 살펴보세요.
          </p>
        </section>
      )}

      {error && (
        <p className="border-destructive bg-destructive/5 text-destructive border-l-2 px-4 py-3 text-sm">
          {error}
        </p>
      )}

      {result && (
        <>
          <p className="border-border text-muted-foreground border-b pb-4 text-sm">
            <span className="text-foreground text-base font-semibold">
              &quot;{submitted}&quot;
            </span>{' '}
            검색 결과{' '}
            <span className="text-foreground text-base font-semibold">
              {total}건
            </span>
          </p>
          <div>
            {items.map((item: SearchItem, idx: number) => {
              const title = item.title ? String(item.title) : '(제목 없음)';
              const path = contentPathFromSearchItem(item);
              const body = item.body ? stripHtml(String(item.body)) : '';
              const card = (
                <>
                  <span className="text-primary text-xs font-semibold tracking-[0.14em] uppercase">
                    검색 결과
                  </span>
                  <h2
                    className="text-foreground mt-1.5 line-clamp-2 text-xl leading-snug font-semibold tracking-tight break-keep group-hover:underline group-hover:underline-offset-4 sm:text-2xl"
                    title={title}
                  >
                    {title}
                  </h2>
                  {body ? (
                    <p
                      className="text-muted-foreground mt-2 line-clamp-2 max-w-3xl text-sm leading-relaxed break-keep sm:text-base"
                      title={body}
                    >
                      {body}
                    </p>
                  ) : null}
                </>
              );
              const cardClass =
                'group block min-w-0 border-b border-border py-6';
              return path === null ? (
                <article key={String(item.id ?? idx)} className={cardClass}>
                  {card}
                </article>
              ) : (
                <Link
                  key={String(item.id ?? idx)}
                  href={path}
                  className={cardClass}
                >
                  {card}
                </Link>
              );
            })}
          </div>
          {hasMore && (
            <div className="flex justify-center">
              <Button
                variant="outline"
                onClick={loadMore}
                disabled={loading}
                className="border-input hover:border-foreground h-12 rounded-full px-8 font-medium"
              >
                {loading ? '불러오는 중...' : '더 보기'}
              </Button>
            </div>
          )}
        </>
      )}

      {showEmpty && (
        <div className="border-border border-b px-6 py-16 text-center">
          <p className="text-foreground font-medium">
            &quot;{submitted}&quot;에 대한 검색 결과가 없습니다.
          </p>
          <p className="text-muted-foreground mt-2 text-sm">
            검색어를 줄이거나 다른 표현으로 다시 검색해 보세요.
          </p>
          <Link
            href={withPublicPathSuffix('/contents')}
            className="border-input text-foreground hover:border-foreground mt-5 inline-flex h-11 items-center justify-center rounded-full border px-5 text-sm font-medium transition-colors"
          >
            전체 콘텐츠 보기
          </Link>
        </div>
      )}
    </div>
  );
}
