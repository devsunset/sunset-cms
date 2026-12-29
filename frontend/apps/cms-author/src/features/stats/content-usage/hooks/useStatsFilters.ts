'use client';

import { useState } from 'react';

import type { StatsBaseFilterState, StatsTimePreset } from '@/features/stats/content-usage/types';

export const STATS_PRESET_OPTIONS: ReadonlyArray<{ value: StatsTimePreset; label: string }> = [
  { value: 'last7d', label: '최근 7일' },
  { value: 'last30d', label: '최근 30일' },
  { value: 'thisMonth', label: '이번 달' },
  { value: 'custom', label: '직접 선택' },
];

export function useStatsFilters<TFilter extends StatsBaseFilterState>(input: {
  initial: TFilter;
}): Readonly<{
  draft: TFilter;
  applied: TFilter;
  searchSeq: number;
  setField: <K extends keyof TFilter>(key: K, v: TFilter[K]) => void;
  onSearch: () => void;
  onReset: () => void;
  presetOptions: typeof STATS_PRESET_OPTIONS;
}> {
  const [draft, setDraft] = useState<TFilter>(input.initial);
  const [applied, setApplied] = useState<TFilter>(input.initial);
  const [searchSeq, setSearchSeq] = useState(0);

  const onSearch = () => {
    setApplied(draft);
    setSearchSeq((n) => n + 1);
  };

  const onReset = () => {
    setDraft(input.initial);
    setApplied(input.initial);
    setSearchSeq((n) => n + 1);
  };

  const setField = <K extends keyof TFilter>(key: K, v: TFilter[K]) => {
    setDraft((prev) => ({ ...prev, [key]: v }));
  };

  return {
    draft,
    applied,
    searchSeq,
    setField,
    onSearch,
    onReset,
    presetOptions: STATS_PRESET_OPTIONS,
  };
}

