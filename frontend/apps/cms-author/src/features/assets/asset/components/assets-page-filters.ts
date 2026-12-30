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
import { type AssetDetailPanelTabKey } from '@/features/assets/asset/components/AssetDetailsPanel';
import { type SearchParamsLike, type UrlSyncApprovalStatus, type UrlSyncFileType } from '@/features/assets/asset/components/assets-page/assets-page-helpers';
import { ASSETS_LIST_COPYWRITING } from '@/features/assets/asset/lib/constants/assets-list-copywriting';
import { type AssetAccessibleGroups } from '@/features/assets/asset/services/assets';
import { type AssetFolderNodeResponse } from '@/features/assets/asset/types/asset';



export function buildGroupCodeToLabelMap(
  ag: AssetAccessibleGroups | null | undefined,
  folderNodes: readonly AssetFolderNodeResponse[],
): Map<string, string> {
  const m = new Map<string, string>();
  if (ag != null) {
    for (const g of ag.groups) {
      const label = g.name.trim().length > 0 ? g.name : g.code;
      m.set(g.code, label);
    }
  }
  for (const n of folderNodes) {
    const label = n.groupName.trim().length > 0 ? n.groupName : n.groupCode;
    m.set(n.groupCode, label);
  }
  return m;
}

export function _computeSearchScopeDescription(
  showGroupNodes: boolean,
  viewAllAllowed: boolean,
  groupSelection: string,
  groupCodeToLabel: ReadonlyMap<string, string>,
  selectedYear: string | null,
  selectedMonth: string | null,
  selectedDay: string | null,
): string {
  const sc = ASSETS_LIST_COPYWRITING.search;
  if (showGroupNodes) {
    if (viewAllAllowed && groupSelection === GROUP_SELECTION_ALL) {
      if (
        selectedYear != null ||
        selectedMonth != null ||
        selectedDay != null
      ) {
        return sc.scopeAllGroupsWithDate;
      }
      return sc.scopeAllGroups;
    }
    const g = groupCodeToLabel.get(groupSelection) ?? groupSelection;
    return sc.scopeGroup(g);
  }
  return sc.scopeDefault;
}

export function countFacetActiveFilters(input: {
  readonly approvalStatus: UrlSyncApprovalStatus;
  readonly fileType: UrlSyncFileType;
  readonly mimeType: string | undefined;
  readonly uploadedDateFrom: string | undefined;
  readonly uploadedDateTo: string | undefined;
  readonly categoryId: string | undefined;
}): number {
  let n = 0;
  if (input.approvalStatus != null) {
    n += 1;
  }
  if (input.fileType != null) {
    n += 1;
  }
  if (input.mimeType != null && input.mimeType.length > 0) {
    n += 1;
  }
  if (input.uploadedDateFrom != null || input.uploadedDateTo != null) {
    n += 1;
  }
  if (input.categoryId != null && input.categoryId.length > 0) {
    n += 1;
  }
  return n;
}

export function computeHasNarrowingFilters(input: {
  readonly appliedQ: string;
  readonly mimeType: string | undefined;
  readonly fileType: UrlSyncFileType;
  readonly approvalStatus: UrlSyncApprovalStatus;
  readonly uploadedDateFrom: string | undefined;
  readonly uploadedDateTo: string | undefined;
  readonly categoryId: string | undefined;
  readonly selectedYear: string | null;
  readonly selectedMonth: string | null;
  readonly selectedDay: string | null;
  readonly showGroupNodes: boolean;
  readonly viewAllAllowed: boolean;
  readonly groupSelection: string;
}): boolean {
  return (
    input.appliedQ.trim().length > 0 ||
    input.mimeType != null ||
    input.fileType != null ||
    input.approvalStatus != null ||
    input.uploadedDateFrom != null ||
    input.uploadedDateTo != null ||
    (input.categoryId != null && input.categoryId.length > 0) ||
    input.selectedYear != null ||
    input.selectedMonth != null ||
    input.selectedDay != null ||
    (input.showGroupNodes &&
      input.viewAllAllowed &&
      input.groupSelection !== GROUP_SELECTION_ALL)
  );
}

export function computeAssetGridEmptyListKind(
  isLoading: boolean,
  itemsLength: number,
  hasNarrowing: boolean,
): 'narrowed' | 'emptyLibrary' | undefined {
  if (isLoading || itemsLength > 0) {
    return undefined;
  }
  return hasNarrowing ? 'narrowed' : 'emptyLibrary';
}

export function mergeQueryStringUpdates(
  searchParams: SearchParamsLike,
  next: Record<string, string | undefined>,
): string {
  const sp = new URLSearchParams(searchParams.toString());
  for (const [k, v] of Object.entries(next)) {
    if (v == null || v.trim().length === 0) {
      sp.delete(k);
    } else {
      sp.set(k, v.trim());
    }
  }
  return sp.toString();
}

export function replaceListUrlWithDetailParams(
  searchParams: SearchParamsLike,
  assetId: number | null,
  tab: AssetDetailPanelTabKey,
): string {
  const sp = new URLSearchParams(searchParams.toString());
  if (assetId == null) {
    sp.delete('assetId');
    sp.delete('panel');
  } else {
    sp.set('assetId', String(assetId));
    if (tab === 'versions') {
      sp.set('panel', 'version');
    } else if (tab === 'compliance') {
      sp.set('panel', 'compliance');
    } else {
      sp.delete('panel');
    }
  }
  return sp.toString();
}
