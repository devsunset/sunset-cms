/** 목록 API와 동일한 선택지 (백엔드 size 상한 100 이하) */
export const PAGE_SIZE_OPTIONS = [10, 20, 30, 40, 50] as const;

export type PageSizeOption = (typeof PAGE_SIZE_OPTIONS)[number];

/** 시스템 관리 목록 등 기본 페이지 크기 */
export const DEFAULT_PAGE_SIZE: PageSizeOption = 10;

/** 0-based currentPage, totalPages — 표시할 페이지 인덱스 목록 (최대 maxButtons개) */
export function computePageIndices(currentPage: number, totalPages: number, maxButtons = 7): number[] {
  if (totalPages <= 0) {
    return [];
  }
  if (totalPages <= maxButtons) {
    return Array.from({ length: totalPages }, (_, i) => i);
  }
  const half = Math.floor(maxButtons / 2);
  let start = Math.max(0, currentPage - half);
  let end = Math.min(totalPages - 1, start + maxButtons - 1);
  if (end - start + 1 < maxButtons) {
    start = Math.max(0, end - maxButtons + 1);
  }
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

/**
 * 목록 표시 범위(1-based). 실제 렌더된 행 수(rowCount)를 알면 그 수와 일치시키고,
 * 모르면 총건수 기준으로 계산한다. 총건수·표시범위 문구와 행 수가 어긋나지 않게 한다.
 */
export function computeDisplayRange(
  page: number,
  pageSize: number,
  total: number,
  rowCount?: number,
): { from: number; to: number } {
  if (total <= 0 || pageSize <= 0) {
    return { from: 0, to: 0 };
  }
  const from = page * pageSize + 1;
  if (from > total) {
    return { from: 0, to: 0 };
  }
  const byTotal = Math.min((page + 1) * pageSize, total);
  if (rowCount == null) {
    return { from, to: byTotal };
  }
  if (rowCount <= 0) {
    return { from: 0, to: 0 };
  }
  return { from, to: Math.min(from + rowCount - 1, byTotal) };
}

/**
 * 목록 No(내림차순): 최신 행이 총건수부터 감소한다.
 * 백엔드 `CommonUtil.applyDescendingListNo`(listNo)와 동일 규칙이라
 * 서버 listNo가 없거나 어긋나도 화면 번호가 총건수·페이지와 일치한다.
 */
export function descendingListNo(
  total: number,
  page: number,
  pageSize: number,
  rowIndex: number,
): number | null {
  if (total <= 0 || pageSize <= 0) {
    return null;
  }
  const n = total - (page * pageSize + rowIndex);
  return n >= 1 ? n : null;
}

export function clampPageSize(n: number): PageSizeOption {
  if (PAGE_SIZE_OPTIONS.includes(n as PageSizeOption)) {
    return n as PageSizeOption;
  }
  return DEFAULT_PAGE_SIZE;
}
