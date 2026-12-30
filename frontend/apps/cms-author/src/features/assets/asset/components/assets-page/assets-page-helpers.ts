import { GROUP_SELECTION_ALL } from '@/features/assets/asset/components/asset-upload/AssetUploadWizard';
import type { AssetFacets } from '@/features/assets/asset/services/assets';

/** `useSearchParams()` 또는 `URLSearchParams` — 목록 URL 동기화용 최소 인터페이스 */
export type SearchParamsLike = {
  get(name: string): string | null;
  has(name: string): boolean;
  toString(): string;
};

export type UrlSyncFileType = 'IMAGES' | 'VIDEOS' | 'DOCUMENTS' | 'OTHER' | undefined;
export type UrlSyncApprovalStatus = 'APPROVED' | 'REJECTED' | 'SUBMITTED' | 'NO_STATUS' | undefined;

/** 목록 검색(키워드·Facet) — URL 쿼리와 1:1. */
export type AssetListSearchFilters = Readonly<{
  q: string;
  mimeType: string | undefined;
  fileType: UrlSyncFileType;
  approvalStatus: UrlSyncApprovalStatus;
  uploadedDateFrom: string | undefined;
  uploadedDateTo: string | undefined;
  categoryId: string | undefined;
}>;

export const EMPTY_ASSET_LIST_SEARCH_FILTERS: AssetListSearchFilters = {
  q: '',
  mimeType: undefined,
  fileType: undefined,
  approvalStatus: undefined,
  uploadedDateFrom: undefined,
  uploadedDateTo: undefined,
  categoryId: undefined,
};

// --- URL 쿼리 문자열 헬퍼(빈 문자열은 undefined로 정규화) ---
export function readOptionalParam(sp: SearchParamsLike, key: string): string | undefined {
  const v = sp.get(key);
  if (v == null) return undefined;
  const t = v.trim();
  return t.length > 0 ? t : undefined;
}

export function readAssetListSearchFiltersFromSearchParams(searchParams: SearchParamsLike): AssetListSearchFilters {
  return {
    q: readOptionalParam(searchParams, 'q') ?? '',
    mimeType: readOptionalParam(searchParams, 'mimeType'),
    fileType: (readOptionalParam(searchParams, 'fileType') as UrlSyncFileType) ?? undefined,
    approvalStatus: (readOptionalParam(searchParams, 'approvalStatus') as UrlSyncApprovalStatus) ?? undefined,
    uploadedDateFrom: readOptionalParam(searchParams, 'uploadedDateFrom'),
    uploadedDateTo: readOptionalParam(searchParams, 'uploadedDateTo'),
    categoryId: readOptionalParam(searchParams, 'categoryId'),
  };
}

/** URL → 저장소 트리(연·월·일)만 반영. */
export function applyAssetListTreeParamsFromSearchParams(
  searchParams: SearchParamsLike,
  actions: {
    setGroupSelection: (v: string) => void;
    setSelectedYear: (v: string | null) => void;
    setSelectedMonth: (v: string | null) => void;
    setSelectedDay: (v: string | null) => void;
  },
): void {
  if (searchParams.has('groupCode')) {
    const gc = readOptionalParam(searchParams, 'groupCode');
    if (gc !== undefined) {
      actions.setGroupSelection(gc);
    }
  }
  if (searchParams.has('year')) {
    actions.setSelectedYear(readOptionalParam(searchParams, 'year') ?? null);
  }
  if (searchParams.has('month')) {
    actions.setSelectedMonth(readOptionalParam(searchParams, 'month') ?? null);
  }
  if (searchParams.has('day')) {
    actions.setSelectedDay(readOptionalParam(searchParams, 'day') ?? null);
  }
}

export function toInclusiveYmdOrUndefined(toExclusive: string | undefined): string | undefined {
  if (!toExclusive) return undefined;
  const d = new Date(`${toExclusive}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return undefined;
  d.setUTCDate(d.getUTCDate() - 1);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export type ActiveFilterChip = { id: string; label: string; onRemove: () => void };

function treeDateChipLabel(
  y: string,
  m: string,
  d: string,
  selectedYear: string | null,
  selectedMonth: string | null,
  selectedDay: string | null,
): string {
  if (selectedDay != null) {
    return `저장소 날짜: ${y}-${m}-${d}`;
  }
  if (selectedMonth != null) {
    return `저장소: ${y}-${m}`;
  }
  return `저장소 연도: ${y}`;
}

export function buildActiveFilterChips(input: {
  readonly appliedQ: string;
  readonly showGroupNodes: boolean;
  readonly viewAllAllowed: boolean;
  readonly groupSelection: string;
  readonly groupCodeToLabel: ReadonlyMap<string, string>;
  readonly selectedYear: string | null;
  readonly selectedMonth: string | null;
  readonly selectedDay: string | null;
  readonly approvalStatus: UrlSyncApprovalStatus;
  readonly fileType: UrlSyncFileType;
  readonly mimeType: string | undefined;
  readonly uploadedDateFrom: string | undefined;
  readonly uploadedDateTo: string | undefined;
  readonly facetsData: AssetFacets | undefined;
  readonly toInclusiveYmd: typeof toInclusiveYmdOrUndefined;
  readonly onClearSearch: () => void;
  readonly onClearGroupChip: () => void;
  readonly onClearTreeDate: () => void;
  readonly onClearApproval: () => void;
  readonly onClearFileType: () => void;
  readonly onClearMime: () => void;
  readonly onClearUploadedRange: () => void;
  readonly categoryLabel?: string | null;
  readonly onClearCategory?: () => void;
}): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [];
  if (input.appliedQ.trim().length > 0) {
    chips.push({
      id: 'q',
      label: `검색: "${input.appliedQ.trim()}"`,
      onRemove: input.onClearSearch,
    });
  }
  if (input.categoryLabel != null && input.categoryLabel.length > 0 && input.onClearCategory != null) {
    chips.push({
      id: 'category',
      label: `자산 분류: ${input.categoryLabel}`,
      onRemove: input.onClearCategory,
    });
  }
  if (input.showGroupNodes && input.viewAllAllowed && input.groupSelection !== GROUP_SELECTION_ALL) {
    chips.push({
      id: 'group',
      label: `저장소: ${input.groupCodeToLabel.get(input.groupSelection) ?? input.groupSelection}`,
      onRemove: input.onClearGroupChip,
    });
  }
  if (input.selectedYear != null || input.selectedMonth != null || input.selectedDay != null) {
    const y = input.selectedYear ?? '—';
    const m = input.selectedMonth ?? '—';
    const d = input.selectedDay ?? '—';
    chips.push({
      id: 'treeDate',
      label: treeDateChipLabel(y, m, d, input.selectedYear, input.selectedMonth, input.selectedDay),
      onRemove: input.onClearTreeDate,
    });
  }
  if (input.approvalStatus != null) {
    const label =
      input.facetsData?.approvalStatus?.find((x) => x.value === input.approvalStatus)?.label ??
      input.approvalStatus;
    chips.push({
      id: 'approval',
      label: `상태: ${label}`,
      onRemove: input.onClearApproval,
    });
  }
  if (input.fileType != null) {
    const label = input.facetsData?.fileType?.find((x) => x.value === input.fileType)?.label ?? input.fileType;
    chips.push({
      id: 'fileType',
      label: `유형: ${label}`,
      onRemove: input.onClearFileType,
    });
  }
  if (input.mimeType != null) {
    const label =
      input.facetsData?.mimeTypeTopN?.find((x) => x.value === input.mimeType)?.label ?? input.mimeType;
    chips.push({
      id: 'mime',
      label: `MIME: ${label}`,
      onRemove: input.onClearMime,
    });
  }
  if (input.uploadedDateFrom != null || input.uploadedDateTo != null) {
    const bucket = (input.facetsData?.uploadedDateRangeBuckets ?? []).find((b) => {
      const toInc = input.toInclusiveYmd(b.to);
      return b.from === input.uploadedDateFrom && toInc === input.uploadedDateTo;
    });
    const label = bucket === undefined ? '업로드 기간 필터' : `기간: ${bucket.label}`;
    chips.push({
      id: 'uploadedRange',
      label,
      onRemove: input.onClearUploadedRange,
    });
  }
  return chips;
}

export type ContextPathSeg = { id: string; label: string; onNavigate: () => void };

export function buildContextPathSegments(input: {
  readonly showGroupNodes: boolean;
  readonly viewAllAllowed: boolean;
  readonly groupSelection: string;
  readonly groupCodeToLabel: ReadonlyMap<string, string>;
  readonly selectedYear: string | null;
  readonly selectedMonth: string | null;
  readonly selectedDay: string | null;
  readonly onSelectAllAssetsRoot: () => void;
  readonly onSelectGroupFilterOnly: (code: string) => void;
  readonly onNavigateSingleStorageRoot: () => void;
  readonly onNavigateYearCrumb: () => void;
  readonly onNavigateMonthCrumb: () => void;
  readonly onNavigateDayCrumb: () => void;
}): ContextPathSeg[] {
  const segs: ContextPathSeg[] = [];
  if (input.showGroupNodes) {
    if (input.viewAllAllowed) {
      segs.push({ id: 'all', label: '전체 자산', onNavigate: input.onSelectAllAssetsRoot });
      if (input.groupSelection !== GROUP_SELECTION_ALL) {
        segs.push({
          id: `g-${input.groupSelection}`,
          label: input.groupCodeToLabel.get(input.groupSelection) ?? input.groupSelection,
          onNavigate: () => {
            input.onSelectGroupFilterOnly(input.groupSelection);
          },
        });
      }
    } else {
      segs.push({
        id: `g-${input.groupSelection}`,
        label: input.groupCodeToLabel.get(input.groupSelection) ?? input.groupSelection,
        onNavigate: () => {
          input.onSelectGroupFilterOnly(input.groupSelection);
        },
      });
    }
  } else {
    const label = input.groupCodeToLabel.get(input.groupSelection) ?? '저장소';
    segs.push({
      id: 'single-root',
      label,
      onNavigate: input.onNavigateSingleStorageRoot,
    });
  }
  if (input.selectedYear != null) {
    segs.push({
      id: 'y',
      label: input.selectedYear,
      onNavigate: input.onNavigateYearCrumb,
    });
  }
  if (input.selectedMonth != null && input.selectedYear != null) {
    segs.push({
      id: 'm',
      label: input.selectedMonth,
      onNavigate: input.onNavigateMonthCrumb,
    });
  }
  if (input.selectedDay != null && input.selectedYear != null && input.selectedMonth != null) {
    segs.push({
      id: 'd',
      label: input.selectedDay,
      onNavigate: input.onNavigateDayCrumb,
    });
  }
  return segs;
}

