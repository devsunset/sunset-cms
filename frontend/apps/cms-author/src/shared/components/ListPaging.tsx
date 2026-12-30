'use client';

import { type ReactNode, useState } from 'react';
import { ArrowRight } from 'lucide-react';

import { RequiredMarker } from '@/shared/components/FieldLabel';
import {
  IconChevronLeft,
  IconChevronRight,
  IconChevronsLeft,
  IconChevronsRight,
  IconRotateCcw,
  IconSearch,
} from '@/shared/components/UiIcons';
import {
  computeDisplayRange,
  computePageIndices,
  PAGE_SIZE_OPTIONS,
} from '@/shared/lib/pagination';

import { Button, cn, Select } from '@sunset/ui';

type PageSizeSearchRowProps = Readonly<{
  onReset: () => void;
  /** 시스템 관리 검색 패널 톤에 맞춘 구분선·라벨 색 */
  variant?: 'default' | 'system';
  /**
   * 검색 조건 그리드 안에 버튼을 넣을 때 사용.
   * true면 하단 구분선/여백 없이 버튼 묶음만 렌더링한다.
   */
  inline?: boolean;
  className?: string;
}>;

/** 검색 조건 하단: 초기화·검색 (페이지 크기·요약은 그리드 상단 `SystemGridToolbar`로 이동). 검색은 부모 `form`의 `onSubmit`으로 처리(type="submit"). */
export function PageSizeSearchRow({
  onReset,
  variant = 'default',
  inline = false,
  className,
}: PageSizeSearchRowProps) {
  const isSystem = variant === 'system';
  if (inline) {
    return (
      <label className={cn('flex w-full flex-col gap-1 text-xs', className)}>
        {/* DatetimeLocalField(검색 필터)와 동일한 라벨 높이/구조로 끝선을 정렬한다. */}
        <span className="flex items-start gap-1.5 opacity-0" aria-hidden="true">
          <RequiredMarker required={false} size="xs" />
          <span className="min-w-0 flex-1 font-medium text-slate-600">
            액션
          </span>
        </span>
        {/* 여백이 있으면 같은 줄, 부족하면 자연스럽게 다음 줄로 내려간다(겹침 방지). */}
        <div className="ml-auto grid w-full max-w-full grid-cols-2 gap-2 sm:w-max sm:min-w-[13rem]">
          <Button
            type="button"
            variant="outline"
            className={cn(
              'whitespace-nowrap rounded-lg',
              isSystem &&
                'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
            )}
            onClick={onReset}
          >
            <IconRotateCcw className="mr-1" />
            초기화
          </Button>
          <Button
            type="submit"
            className={cn(
              'whitespace-nowrap rounded-lg shadow-sm',
              isSystem &&
                '!border-0 !bg-primary !text-primary-foreground hover:brightness-110 focus-visible:ring-ring/50',
            )}
          >
            <IconSearch className={cn('mr-1', isSystem && '!text-white')} />
            검색
          </Button>
        </div>
      </label>
    );
  }
  return (
    <div
      className={
        isSystem
          ? 'mt-2 flex flex-col gap-2 border-t border-slate-200/80 pt-3 sm:flex-row sm:items-end sm:justify-end'
          : 'mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-end sm:justify-end'
      }
    >
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          className={cn(
            'rounded-lg',
            isSystem &&
              'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
          )}
          onClick={onReset}
        >
          <IconRotateCcw className="mr-1" />
          초기화
        </Button>
        <Button
          type="submit"
          className={cn(
            'rounded-lg shadow-sm',
            isSystem &&
              '!border-0 !bg-primary !text-primary-foreground hover:brightness-110 focus-visible:ring-ring/50',
          )}
        >
          <IconSearch className={cn('mr-1', isSystem && '!text-white')} />
          검색
        </Button>
      </div>
    </div>
  );
}

/** 시스템 목록: 그리드 바로 위 — 페이지당 건수(선택) + 선택적 요약 + `middleSlot` + `rightSlot` */
export function SystemGridToolbar({
  pageSize,
  onPageSizeChange,
  pageSizeOptions,
  page,
  totalPages,
  total,
  rowCount,
  className,
  middleSlot,
  rightSlot,
  showPageSizeLabel = true,
  showResultSummary = true,
}: Readonly<{
  pageSize: number;
  onPageSizeChange: (next: number) => void;
  pageSizeOptions?: readonly number[];
  page: number;
  totalPages: number;
  total: number;
  /** 실제 렌더된 행 수. 주면 표시 범위 문구가 행 수와 일치한다. */
  rowCount?: number;
  className?: string;
  /** 페이지 크기·요약 오른쪽, `rightSlot` 왼쪽(예: 보기·정렬) */
  middleSlot?: ReactNode;
  /** 툴바 맨 오른쪽(예: 페이지 이동·등록) */
  rightSlot?: ReactNode;
  /** false면 「페이지당 건수」 라벨만 숨기고 셀렉트는 유지 */
  showPageSizeLabel?: boolean;
  /** false면 「총 N건 · …」 요약 문구 숨김 */
  showResultSummary?: boolean;
}>) {
  const resolvedPageSizeOptions =
    pageSizeOptions != null && pageSizeOptions.length > 0
      ? pageSizeOptions
      : PAGE_SIZE_OPTIONS;
  const fallbackPageSize = resolvedPageSizeOptions[0];
  const safe = resolvedPageSizeOptions.includes(pageSize)
    ? pageSize
    : fallbackPageSize;
  const { from, to } = computeDisplayRange(page, pageSize, total, rowCount);
  return (
    <div
      className={cn(
        'mb-2 flex flex-col gap-x-4 gap-y-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 sm:flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {showPageSizeLabel ? (
            <span className="whitespace-nowrap text-xs font-medium text-slate-700">
              페이지당 건수
            </span>
          ) : null}
          <Select
            className="h-9 w-[4.5rem] shrink-0 rounded-md border border-slate-200/90 bg-white px-1 text-center text-sm tabular-nums text-slate-900 shadow-sm"
            value={safe}
            title={`표시 범위: ${from}–${to}번째`}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="페이지당 건수"
          >
            {resolvedPageSizeOptions.map((n) => (
              <option key={n} value={n}>
                {n}개
              </option>
            ))}
          </Select>
        </div>
        {showResultSummary ? (
          <p className="whitespace-nowrap break-keep text-sm text-slate-600" aria-live="polite">
            총 <span className="font-semibold text-slate-800">{total}</span>건 ·{' '}
            {from}–{to}번째 표시 · 페이지{' '}
            <span className="font-semibold text-slate-800">{page + 1}</span> /{' '}
            {totalPages}
          </p>
        ) : null}
        {middleSlot}
      </div>
      {rightSlot ? (
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">
          {rightSlot}
        </div>
      ) : null}
    </div>
  );
}

type PaginationNumberBarProps = Readonly<{
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (nextPageIndex: number) => void;
  className?: string;
  /** `toolbar`: 그리드 상단 한 줄용(구분선·여백 없음). 기본은 목록 하단용 */
  variant?: 'footer' | 'toolbar';
}>;

/** « ‹ 1 2 3 › » — `footer`: 목록 하단, `toolbar`: 그리드 상단 툴바 우측 */
export function PaginationNumberBar({
  page,
  totalPages,
  total,
  onPageChange,
  className,
  variant = 'footer',
}: PaginationNumberBarProps) {
  if (total <= 0 || totalPages <= 0) {
    return null;
  }

  const indices = computePageIndices(page, totalPages);

  const btnClass =
    'inline-flex h-9 min-w-[2.25rem] items-center justify-center rounded-md border border-slate-200 bg-white px-2 text-sm font-medium tabular-nums text-slate-700 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40';

  const navClass =
    variant === 'toolbar'
      ? 'flex flex-wrap items-center justify-end gap-1'
      : 'flex flex-wrap items-center justify-center gap-1';

  const nav = (
    <nav className={navClass} aria-label="페이지 이동">
      <button
        type="button"
        className={btnClass}
        disabled={page <= 0}
        onClick={() => onPageChange(0)}
        aria-label="첫 페이지"
      >
        <IconChevronsLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        className={btnClass}
        disabled={page <= 0}
        onClick={() => onPageChange(page - 1)}
        aria-label="이전 페이지"
      >
        <IconChevronLeft className="h-4 w-4" />
      </button>
      {indices.map((idx) => {
        const active = idx === page;
        return (
          <button
            key={idx}
            type="button"
            className={`${btnClass} ${active ? 'border-primary bg-accent font-bold text-foreground ring-1 ring-inset ring-primary/30' : ''}`}
            onClick={() => onPageChange(idx)}
            aria-label={`${idx + 1}페이지`}
            aria-current={active ? 'page' : undefined}
          >
            {idx + 1}
          </button>
        );
      })}
      <button
        type="button"
        className={btnClass}
        disabled={page >= totalPages - 1}
        onClick={() => onPageChange(page + 1)}
        aria-label="다음 페이지"
      >
        <IconChevronRight className="h-4 w-4" />
      </button>
      <button
        type="button"
        className={btnClass}
        disabled={page >= totalPages - 1}
        onClick={() => onPageChange(totalPages - 1)}
        aria-label="마지막 페이지"
      >
        <IconChevronsRight className="h-4 w-4" />
      </button>
    </nav>
  );

  if (variant === 'toolbar') {
    return (
      <div className={cn('flex shrink-0 items-center', className)}>{nav}</div>
    );
  }

  return (
    <div
      className={cn(
        'flex w-full shrink-0 flex-wrap items-center justify-center gap-3 border-t border-slate-200/80 pt-4',
        className,
      )}
    >
      {nav}
      {totalPages >= 10 ? (
        <PageJumpForm
          page={page}
          totalPages={totalPages}
          onPageChange={onPageChange}
        />
      ) : null}
    </div>
  );
}

/** 페이지가 많을 때 번호를 직접 입력해 이동한다. 범위 밖 값은 가장 가까운 페이지로 맞춘다. */
function PageJumpForm({
  page,
  totalPages,
  onPageChange,
}: Readonly<{
  page: number;
  totalPages: number;
  onPageChange: (nextPageIndex: number) => void;
}>) {
  const [draft, setDraft] = useState('');
  return (
    <form
      className="flex items-center gap-1.5 text-sm text-slate-600"
      onSubmit={(e) => {
        e.preventDefault();
        const parsed = Number.parseInt(draft, 10);
        if (!Number.isFinite(parsed)) {
          return;
        }
        const clamped = Math.min(Math.max(parsed, 1), totalPages);
        onPageChange(clamped - 1);
        setDraft('');
      }}
    >
      <label htmlFor="pagination-jump" className="sr-only">
        이동할 페이지 번호 (현재 {page + 1} / {totalPages}페이지)
      </label>
      <input
        id="pagination-jump"
        inputMode="numeric"
        pattern="[0-9]*"
        value={draft}
        onChange={(e) => setDraft(e.target.value.replace(/[^0-9]/g, ''))}
        placeholder={String(page + 1)}
        className="h-9 w-16 rounded-md border border-slate-200 bg-white px-2 text-center text-sm tabular-nums text-slate-800 shadow-sm transition-colors placeholder:text-slate-400 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      />
      <span aria-hidden>/ {totalPages}</span>
      <button
        type="submit"
        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <ArrowRight className="h-4 w-4" aria-hidden />
        이동
      </button>
    </form>
  );
}
