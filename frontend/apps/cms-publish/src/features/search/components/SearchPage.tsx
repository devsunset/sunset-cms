'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

import {
  chromeStrings,
  clientSiteLocale,
  localizedHref,
  pageStrings,
} from '../../site/lib/locale';
import { searchContents } from '../services/search';
import type { SearchItem, SearchResultResponse } from '../types/search';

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
  const locale = clientSiteLocale();
  const strings = pageStrings(locale);
  const chrome = chromeStrings(locale);
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<SearchResultResponse | null>(null);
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
          aria-label={strings.breadcrumb}
          className="text-muted-foreground flex items-center gap-1.5 text-sm"
        >
          <Link
            href={localizedHref('/', locale)}
            className="hover:text-foreground inline-flex min-h-11 shrink-0 items-center transition-colors"
          >
            {chrome.home}
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="text-foreground font-medium">
            {chrome.search}
          </span>
        </nav>
        <h1 className="text-foreground mt-2 text-3xl font-semibold tracking-tight break-keep sm:text-4xl">
          {chrome.search}
        </h1>
        <p className="text-muted-foreground mt-3 max-w-2xl text-base leading-relaxed break-keep">
          {strings.searchIntro}
        </p>
        <form
          onSubmit={handleSearch}
          role="search"
          className="mt-8 flex w-full max-w-2xl items-center gap-3"
        >
          <div className="min-w-0 flex-1">
            <Input
              type="text"
              placeholder={strings.searchPlaceholder}
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              className="border-input bg-card text-foreground h-12 w-full rounded-full px-5 text-base shadow-none"
              clearAriaLabel={strings.searchClear}
              aria-label={strings.searchKeyword}
            />
          </div>
          <Button
            type="submit"
            disabled={loading}
            className="bg-foreground text-background hover:bg-primary hover:text-primary-foreground h-12 shrink-0 rounded-full px-7 text-[15px] font-medium"
          >
            {loading ? strings.searching : chrome.searchButton}
          </Button>
        </form>
      </header>

      {!result && !loading && (
        <section aria-label={strings.searchGuide} className="space-y-4">
          <div>
            <h2 className="text-muted-foreground text-sm font-medium">
              {strings.suggestedSearches}
            </h2>
            <ul className="mt-1 flex flex-wrap gap-x-5">
              {strings.suggestedTerms.map((term) => (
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
            {strings.searchGuideText}
          </p>
          {recentSearches.length > 0 && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-muted-foreground text-sm font-medium">
                  {strings.recentSearches}
                </h2>
                <button
                  type="button"
                  className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center text-xs"
                  onClick={clearRecentSearches}
                >
                  {strings.clearAll}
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
            {strings.searchFallbackPrefix}{' '}
            <Link
              href={localizedHref(withPublicPathSuffix('/contents'), locale)}
              className="text-primary hover:underline"
            >
              {chrome.allContents}
            </Link>
            {strings.searchFallbackSuffix}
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
            {strings.searchResults}{' '}
            <span className="text-foreground text-base font-semibold">
              {strings.resultCount(total)}
            </span>
          </p>
          <div>
            {items.map((item: SearchItem, idx: number) => {
              const title = item.title ? String(item.title) : strings.untitled;
              const path = contentPathFromSearchItem(item);
              const body = item.body ? stripHtml(String(item.body)) : '';
              const card = (
                <>
                  <span className="text-primary text-xs font-semibold tracking-[0.14em] uppercase">
                    {strings.searchResults}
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
                  href={localizedHref(path, locale)}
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
                {loading ? strings.loadingMore : strings.loadMore}
              </Button>
            </div>
          )}
        </>
      )}

      {showEmpty && (
        <div className="border-border border-b px-6 py-16 text-center">
          <p className="text-foreground font-medium">
            {strings.noSearchResults(submitted)}
          </p>
          <p className="text-muted-foreground mt-2 text-sm">
            {strings.noSearchResultsHint}
          </p>
          <Link
            href={localizedHref(withPublicPathSuffix('/contents'), locale)}
            className="border-input text-foreground hover:border-foreground mt-5 inline-flex h-11 items-center justify-center rounded-full border px-5 text-sm font-medium transition-colors"
          >
            {strings.viewAllContents}
          </Link>
        </div>
      )}
    </div>
  );
}
