'use client';

import { ChevronDown, ChevronUp, Filter } from 'lucide-react';

import { cn } from '@sunset/ui';

type FilterExpandToggleProps = Readonly<{
  expanded: boolean;
  onToggle: () => void;
}>;

/** 추가 검색 조건 펼침 — 라벨과 함께 표시한다 (아이콘만 두지 않음) */
export function FilterExpandToggle({
  expanded,
  onToggle,
}: FilterExpandToggleProps) {
  return (
    <div className="my-0.5 flex w-full justify-center">
      <button
        type="button"
        className={cn(
          'inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-md border border-slate-200/90 bg-white/80 px-2 text-xs font-medium text-slate-600 shadow-sm transition-colors',
          'hover:border-slate-300 hover:bg-white hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35',
        )}
        aria-expanded={expanded}
        aria-label={expanded ? '추가 검색 조건 접기' : '추가 검색 조건 펼치기'}
        onClick={onToggle}
      >
        <Filter className="h-3.5 w-3.5" aria-hidden />
        {expanded ? '상세 조건 접기' : '상세 조건 펼치기'}
        {expanded ? (
          <ChevronUp className="h-3.5 w-3.5" aria-hidden />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" aria-hidden />
        )}
      </button>
    </div>
  );
}
