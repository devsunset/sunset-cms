import type { SortingState } from '@tanstack/react-table';

/** 서버 `sortBy`와 동일한 컬럼 id (accessorKey). */
const ALLOWED_SORT_IDS = new Set<string>([
  'id',
  'requestType',
  'priority',
  'status',
  'requestedByUsername',
  'currentStageNo',
  'itemCount',
  'requestedAt',
  'scheduleAt',
]);

export const DEFAULT_DEPLOY_QUEUE_SORT: SortingState = [{ id: 'requestedAt', desc: true }];

export function deployQueueSortingToQueryParams(
  sorting: SortingState,
): Readonly<{ sortBy: string; sortDir: 'ASC' | 'DESC' }> {
  const first = sorting[0];
  if (!first) {
    return { sortBy: 'requestedAt', sortDir: 'DESC' };
  }
  const sortBy = ALLOWED_SORT_IDS.has(first.id) ? first.id : 'requestedAt';
  return { sortBy, sortDir: first.desc ? 'DESC' : 'ASC' };
}
