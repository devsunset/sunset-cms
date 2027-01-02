'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';

import { IconChevronDown, IconChevronUp, IconSearch } from '@/shared/components/UiIcons';

import { cn } from '@sunset/ui';

type SystemFilterPanelProps = Readonly<{
  title?: string;
  children: ReactNode;
  className?: string;
  /** 최초 렌더 시 본문(폼) 펼침 여부 (기본: false — 조건이 많아 첫 화면을 차지하지 않게 접어 둔다) */
  defaultOpen?: boolean;
  /** 제목 오른쪽 (예: 활성 필터 개수 배지) */
  titleExtra?: ReactNode;
  /** 헤더 우측, 접기/펼치기 아이콘 왼쪽 (예: 초기화) */
  headerBeforeToggle?: ReactNode;
  /**
   * 검색 조건 영역에서 조회 실행(`검색` 클릭과 동일).
   * 부모 `form`의 `onSubmit`에 연결하며, 텍스트 `input`에서 Enter는 implicit submit으로 처리된다.
   */
  onEnterSearch?: () => void;
}>;

/**
 * `select`·날짜 트리거 등 implicit submit이 어려운 컨트롤에서 Enter → 검색 보조.
 * 모달·다이얼로그 내부는 `data-skip-enter-search`로 제외 가능.
 */
/** DOM `KeyboardEvent`(폼에 `addEventListener`로 붙일 때와 동일). */
export function handleFilterPanelEnterAsSearch(e: globalThis.KeyboardEvent, onSearch: () => void): void {
  if (e.key !== 'Enter') {
    return;
  }
  if (e.isComposing) {
    return;
  }
  if (e.repeat) {
    return;
  }
  const target = e.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }
  if (target.closest('[data-skip-enter-search="true"]')) {
    return;
  }
  if (target.tagName === 'TEXTAREA') {
    return;
  }
  if (target.tagName === 'SELECT') {
    e.preventDefault();
    onSearch();
    return;
  }
  if (target.tagName === 'BUTTON' && target.dataset.enterSubmitSearch === 'true') {
    e.preventDefault();
    onSearch();
  }
}

/** 검색 조건 패널: 카드 표면 + 헤어라인. 헤더 우측에서 본문 접기/펼치기 */
export function SystemFilterPanel({
  title = '검색 조건',
  children,
  className,
  defaultOpen = false,
  titleExtra,
  headerBeforeToggle,
  onEnterSearch,
}: SystemFilterPanelProps) {
  const [panelOpen, setPanelOpen] = useState(defaultOpen);
  const hasTitle = title.length > 0;
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const form = formRef.current;
    if (form == null || onEnterSearch == null) {
      return;
    }
    const handler = (ev: globalThis.KeyboardEvent) => {
      handleFilterPanelEnterAsSearch(ev, onEnterSearch);
    };
    form.addEventListener('keydown', handler);
    return () => form.removeEventListener('keydown', handler);
  }, [onEnterSearch, panelOpen, hasTitle]);

  return (
    <div
      className={cn(
        'overflow-hidden rounded-lg border border-border bg-card',
        className,
      )}
    >
      {hasTitle ? (
        <div
          className={cn(
            'flex items-center justify-between gap-3 border-b border-border bg-muted/60 px-3 py-1.5 text-foreground',
            panelOpen ? 'rounded-t-lg' : 'rounded-lg',
          )}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <IconSearch className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="text-[13px] font-semibold tracking-tight">{title}</span>
            {titleExtra}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {headerBeforeToggle}
            <button
              type="button"
              className={cn(
                'inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-muted-foreground',
                'transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
              )}
              aria-expanded={panelOpen}
              aria-label={panelOpen ? '검색 조건 접기' : '검색 조건 펼치기'}
              onClick={() => {
                setPanelOpen((v) => !v);
              }}
            >
              {panelOpen ? '접기' : '펼치기'}
              {panelOpen ? (
                <IconChevronUp className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <IconChevronDown className="h-3.5 w-3.5" aria-hidden />
              )}
            </button>
          </div>
        </div>
      ) : null}
      {hasTitle && !panelOpen ? null : (
        <form
          ref={formRef}
          role="search"
          className={cn(
            'bg-card p-2.5',
            !hasTitle && 'rounded-lg',
            hasTitle && panelOpen && 'rounded-b-lg',
          )}
          onSubmit={(e) => {
            e.preventDefault();
            onEnterSearch?.();
          }}
        >
          {children}
        </form>
      )}
    </div>
  );
}
