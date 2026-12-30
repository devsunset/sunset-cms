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

import { ASSETS_LIST_COPYWRITING } from '@/features/assets/asset/lib/constants/assets-list-copywriting';
import { type AssetFolderNodeResponse } from '@/features/assets/asset/types/asset';
import { IconChevronDown, IconRotateCcw } from '@/shared/components/UiIcons';

import { buildEffectiveTree,EffectiveTree, FolderTreeYearsList, TreeDay, TreeYear } from './AssetsFolderTree';
import { COUNT_BADGE_ACTIVE, COUNT_BADGE_BASE } from './AssetsPageBadges';

import { Button } from '@sunset/ui';

export function AssetsPageStorageRail(
  props: Readonly<{
    onResetSelection: () => void;
    showGroupNodes: boolean;
    viewAllAllowed: boolean;
    accessibleCodes: readonly string[];
    foldersData: readonly AssetFolderNodeResponse[];
    expandedGroupCodesInRail: ReadonlySet<string>;
    onToggleGroupRailExpanded: (code: string) => void;
    groupCodeToLabel: ReadonlyMap<string, string>;
    groupSelection: string;
    selectedYear: string | null;
    selectedMonth: string | null;
    selectedDay: string | null;
    expandedYear: string;
    expandedMonth: string;
    rootAllAssetsRowActive: boolean;
    singleTreeRootRowActive: boolean;
    allScopeTree: EffectiveTree;
    effectiveTree: EffectiveTree;
    onSelectAllAssetsRoot: () => void;
    onSelectGroupFilterOnly: (code: string) => void;
    onFolderYearClick: (y: TreeYear) => void;
    onFolderMonthClick: (year: string, month: string) => void;
    onFolderDaySelect: (d: TreeDay) => void;
    onFolderYearClickForGroup: (groupCode: string, y: TreeYear) => void;
    onFolderMonthClickForGroup: (
      groupCode: string,
      year: string,
      month: string,
    ) => void;
    onFolderDaySelectForGroup: (groupCode: string, d: TreeDay) => void;
  }>,
) {
  return (
    <aside className="rounded-lg border border-slate-200/80 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-slate-900">
            저장소
          </h3>
          {ASSETS_LIST_COPYWRITING.railStorage.intro.length > 0 ? (
            <p className="mt-0.5 text-[11px] text-slate-500">
              {ASSETS_LIST_COPYWRITING.railStorage.intro}
            </p>
          ) : null}
        </div>
        <Button
          variant="outline"
          size="sm"
          className="shrink-0 rounded-lg px-3"
          onClick={props.onResetSelection}
        >
          <IconRotateCcw className="mr-1 h-4 w-4" aria-hidden />
          전체
        </Button>
      </div>

      <div className="space-y-1">
        {props.showGroupNodes ? (
          <>
            {props.viewAllAllowed ? (
              <button
                type="button"
                onClick={() => {
                  props.onSelectAllAssetsRoot();
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-ring ${
                  props.rootAllAssetsRowActive
                    ? 'bg-accent text-foreground'
                    : 'text-slate-800 hover:bg-slate-50'
                }`}
              >
                <span>전체 자산</span>
                <span
                  className={`${COUNT_BADGE_BASE} ${props.rootAllAssetsRowActive ? COUNT_BADGE_ACTIVE : ''}`}
                >
                  {props.allScopeTree.total}
                </span>
              </button>
            ) : null}

            {props.accessibleCodes.map((code) => {
              const treeForGroup = buildEffectiveTree(props.foldersData, code);
              const railExpanded = props.expandedGroupCodesInRail.has(code);
              const label = props.groupCodeToLabel.get(code) ?? code;
              const groupRowActive =
                props.groupSelection === code &&
                props.selectedYear == null &&
                props.selectedMonth == null &&
                props.selectedDay == null;
              return (
                <div
                  key={code}
                  className="mt-2 border-t border-slate-100 pt-2 first:mt-0 first:border-t-0 first:pt-0"
                >
                  <div className="flex min-w-0 items-start gap-1">
                    <button
                      type="button"
                      className="mt-1 shrink-0 rounded-md p-1 text-slate-500 outline-none transition hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-ring"
                      aria-expanded={railExpanded}
                      aria-label={
                        railExpanded
                          ? `${label} 하위 날짜 접기`
                          : `${label} 하위 날짜 펼치기`
                      }
                      onClick={() => {
                        props.onToggleGroupRailExpanded(code);
                      }}
                    >
                      <IconChevronDown
                        className={`h-4 w-4 transition-transform ${railExpanded ? 'rotate-0' : '-rotate-90'}`}
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      className={`flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-ring ${
                        groupRowActive
                          ? 'bg-accent text-foreground'
                          : 'text-slate-800 hover:bg-slate-50'
                      }`}
                      onClick={() => {
                        props.onSelectGroupFilterOnly(code);
                      }}
                    >
                      <span className="truncate font-medium" title={label}>{label}</span>
                      <span
                        className={`${COUNT_BADGE_BASE} ${groupRowActive ? COUNT_BADGE_ACTIVE : ''}`}
                      >
                        {treeForGroup.total}
                      </span>
                    </button>
                  </div>
                  {railExpanded ? (
                    <div className="mt-1 pl-6">
                      <FolderTreeYearsList
                        years={treeForGroup.years}
                        expandedYear={props.expandedYear}
                        expandedMonth={props.expandedMonth}
                        selectedYear={props.selectedYear}
                        selectedMonth={props.selectedMonth}
                        selectedDay={props.selectedDay}
                        onYearClick={(y) => {
                          props.onFolderYearClickForGroup(code, y);
                        }}
                        onMonthHeaderClick={(year, month) => {
                          props.onFolderMonthClickForGroup(code, year, month);
                        }}
                        onDaySelect={(d) => {
                          props.onFolderDaySelectForGroup(code, d);
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              );
            })}
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={props.onResetSelection}
              className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-ring ${
                props.singleTreeRootRowActive
                  ? 'bg-accent text-foreground'
                  : 'text-slate-800 hover:bg-slate-50'
              }`}
            >
              <span>전체 자산</span>
              <span
                className={`${COUNT_BADGE_BASE} ${props.singleTreeRootRowActive ? COUNT_BADGE_ACTIVE : ''}`}
              >
                {props.effectiveTree.total}
              </span>
            </button>

            <FolderTreeYearsList
              years={props.effectiveTree.years}
              expandedYear={props.expandedYear}
              expandedMonth={props.expandedMonth}
              selectedYear={props.selectedYear}
              selectedMonth={props.selectedMonth}
              selectedDay={props.selectedDay}
              onYearClick={props.onFolderYearClick}
              onMonthHeaderClick={props.onFolderMonthClick}
              onDaySelect={props.onFolderDaySelect}
            />
          </>
        )}
      </div>
    </aside>
  );
}

// ==================== 페이지 본문: 상태 · React Query · 레이아웃 ====================
