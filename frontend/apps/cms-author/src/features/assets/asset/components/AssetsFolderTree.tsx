'use client';

/**
 * 자산 목록·저장소 탐색·검색·Facet·상세가 한 화면에 모여 있다.
 *
 * 읽는 순서(데이터 흐름):
 * 1. URL `searchParams` ↔ 로컬 필터 상태 동기화(새로고침·공유 링크 대응).
 * 2. 저장소 그룹·연·월·일 + Facet + 검색어 → `useAssets` / `useAssetFacets`에 같은 스코프로 전달.
 * 3. 왼쪽 레일: `useAssetFolders` 결과를 `buildEffectiveTree`로 트리 UI용 구조로 변환.
 * 4. 본문: 그리드·리스트, 선택 시 일괄 작업, 카드 클릭 시 상세 `AssetDetailsPanel`.
 *
 * API·쿼리스트링 의미는 `services/assets.ts`, React Query 키는 `hooks/useAssets.ts` 등과 대응한다.
 */

import { GROUP_SELECTION_ALL } from '@/features/assets/asset/components/asset-upload/AssetUploadWizard';
import { type AssetFolderNodeResponse } from '@/features/assets/asset/types/asset';

import { COUNT_BADGE_ACTIVE, COUNT_BADGE_BASE } from './AssetsPageBadges';


export type TreeDay = { year: string; month: string; day: string; count: number };

export type TreeMonth = { month: string; count: number; days: TreeDay[] };

export type TreeYear = { year: string; count: number; months: TreeMonth[] };

export type EffectiveTree = {
  years: TreeYear[];
  latestYear: string;
  latestMonth: string;
  total: number;
};

/** 폴더 API 노드(그룹×날짜×건수)를 연→월→일 트리로 합산. `GROUP_SELECTION_ALL`이면 전체 그룹 합침. */

export function buildEffectiveTree(
  nodes: readonly AssetFolderNodeResponse[],
  groupSelection: string,
): EffectiveTree {
  const effectiveNodes =
    groupSelection === GROUP_SELECTION_ALL
      ? nodes
      : nodes.filter((n) => n.groupCode === groupSelection);

  const total = effectiveNodes.reduce((s, n) => s + (n.count ?? 0), 0);

  // year-month-day -> sum(count)
  const byYMD = new Map<string, TreeDay>();
  for (const n of effectiveNodes) {
    const key = `${n.year}-${n.month}-${n.day}`;
    const cur = byYMD.get(key);
    if (cur) {
      byYMD.set(key, { ...cur, count: cur.count + (n.count ?? 0) });
    } else {
      byYMD.set(key, {
        year: n.year,
        month: n.month,
        day: n.day,
        count: n.count ?? 0,
      });
    }
  }

  const yearsMap = new Map<string, Map<string, TreeDay[]>>();
  for (const d of byYMD.values()) {
    if (!yearsMap.has(d.year)) yearsMap.set(d.year, new Map());
    const m = yearsMap.get(d.year)!;
    if (!m.has(d.month)) m.set(d.month, []);
    m.get(d.month)!.push(d);
  }

  const years: TreeYear[] = [...yearsMap.entries()]
    .map(([year, monthsMap]) => {
      const months: TreeMonth[] = [...monthsMap.entries()].map(
        ([month, daysArr]) => {
          const days = [...daysArr].sort((a, b) =>
            (a.day ?? '').localeCompare(b.day ?? ''),
          );
          const monthCount = days.reduce((s, x) => s + x.count, 0);
          return { month, count: monthCount, days };
        },
      );

      months.sort((a, b) => a.month.localeCompare(b.month));
      const yearCount = months.reduce((s, m) => s + m.count, 0);
      return { year, count: yearCount, months };
    })
    .sort((a, b) => a.year.localeCompare(b.year));

  const lastYear = years.at(-1);
  const latestYear = lastYear?.year ?? '';
  const latestMonth =
    lastYear != null && lastYear.months.length > 0
      ? (lastYear.months.at(-1)?.month ?? '')
      : '';

  return { years, latestYear, latestMonth, total };
}

export function FolderTreeDayButton({
  day,
  selected,
  onSelect,
}: Readonly<{
  day: TreeDay;
  selected: boolean;
  onSelect: (d: TreeDay) => void;
}>) {
  return (
    <button
      type="button"
      className={`flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-xs ${
        selected
          ? 'bg-accent text-foreground'
          : 'text-slate-600 hover:bg-slate-50'
      }`}
      onClick={() => onSelect(day)}
    >
      <span>{day.day}</span>
      <span className="text-[10px] text-slate-500">{day.count}</span>
    </button>
  );
}

export function FolderTreeMonthsList({
  year,
  months,
  expandedMonth,
  selectedYear,
  selectedMonth,
  selectedDay,
  onMonthHeaderClick,
  onDaySelect,
}: Readonly<{
  year: string;
  months: TreeMonth[];
  expandedMonth: string;
  selectedYear: string | null;
  selectedMonth: string | null;
  selectedDay: string | null;
  onMonthHeaderClick: (year: string, month: string) => void;
  onDaySelect: (d: TreeDay) => void;
}>) {
  return (
    <>
      {months.map((m) => {
        const isExpanded = expandedMonth === m.month;
        return (
          <div key={m.month}>
            <button
              type="button"
              className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring ${
                isExpanded ? 'bg-slate-100' : 'hover:bg-slate-50'
              }`}
              onClick={() => onMonthHeaderClick(year, m.month)}
            >
              <span className="text-slate-700">{m.month}</span>
              <span
                className={`${COUNT_BADGE_BASE} ${isExpanded ? COUNT_BADGE_ACTIVE : ''}`}
              >
                {m.count}
              </span>
            </button>
            {isExpanded ? (
              <div className="mt-1 space-y-1 pl-2">
                {m.days.map((d) => (
                  <FolderTreeDayButton
                    key={`${d.year}-${d.month}-${d.day}`}
                    day={d}
                    selected={
                      selectedYear === d.year &&
                      selectedMonth === d.month &&
                      selectedDay === d.day
                    }
                    onSelect={onDaySelect}
                  />
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </>
  );
}

export function FolderTreeYearsList({
  years,
  expandedYear,
  expandedMonth,
  selectedYear,
  selectedMonth,
  selectedDay,
  onYearClick,
  onMonthHeaderClick,
  onDaySelect,
}: Readonly<{
  years: TreeYear[];
  expandedYear: string;
  expandedMonth: string;
  selectedYear: string | null;
  selectedMonth: string | null;
  selectedDay: string | null;
  onYearClick: (y: TreeYear) => void;
  onMonthHeaderClick: (year: string, month: string) => void;
  onDaySelect: (d: TreeDay) => void;
}>) {
  return (
    <>
      {years.map((y) => (
        <div key={y.year} className="mt-2">
          <button
            type="button"
            className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring ${
              expandedYear === y.year ? 'bg-slate-50' : 'hover:bg-slate-50'
            }`}
            onClick={() => onYearClick(y)}
          >
            <span className="font-medium">{y.year}</span>
            <span
              className={`${COUNT_BADGE_BASE} ${expandedYear === y.year ? COUNT_BADGE_ACTIVE : ''}`}
            >
              {y.count}
            </span>
          </button>

          {expandedYear === y.year ? (
            <div className="mt-1 space-y-1 pl-2">
              <FolderTreeMonthsList
                year={y.year}
                months={y.months}
                expandedMonth={expandedMonth}
                selectedYear={selectedYear}
                selectedMonth={selectedMonth}
                selectedDay={selectedDay}
                onMonthHeaderClick={onMonthHeaderClick}
                onDaySelect={onDaySelect}
              />
            </div>
          ) : null}
        </div>
      ))}
    </>
  );
}

// --- 그리드 카드: 이미지는 렌디션 URL, 그 외 MIME은 DocumentTypeIcon ---
