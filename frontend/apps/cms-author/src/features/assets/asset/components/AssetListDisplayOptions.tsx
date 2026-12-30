'use client';

/**
 * **보기(그리드/리스트)** 토글 — 정렬은 리스트 헤더 클릭·API 기본값으로 처리.
 */
import { ASSETS_LIST_COPYWRITING } from '@/features/assets/asset/lib/constants/assets-list-copywriting';
import { IconGrid, IconList } from '@/shared/components/UiIcons';

import { cn } from '@sunset/ui';

export type AssetListViewMode = 'grid' | 'list';

export type AssetListSortBy =
  | 'UPLOADED_DATE'
  | 'CREATED_AT'
  | 'MODIFIED_AT'
  | 'NAME'
  | 'FILE_SIZE';

export type AssetListSortDir = 'ASC' | 'DESC';

export function AssetListDisplayOptions(
  props: Readonly<{
    viewMode: AssetListViewMode;
    onViewModeChange: (v: AssetListViewMode) => void;
    disabled?: boolean;
  }>,
) {
  const { viewMode, onViewModeChange, disabled = false } = props;

  const vs = ASSETS_LIST_COPYWRITING.viewSort;

  const segBtn =
    'inline-flex size-8 shrink-0 items-center justify-center rounded-md transition-colors disabled:opacity-50';

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
      <div
        className="inline-flex rounded-lg border border-slate-200/90 bg-slate-50/60 p-0.5"
        role="toolbar"
        aria-label={vs.viewLabel}
      >
        <button
          type="button"
          className={cn(
            segBtn,
            viewMode === 'grid' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900',
          )}
          disabled={disabled || viewMode === 'grid'}
          aria-label={vs.grid}
          aria-pressed={viewMode === 'grid'}
          onClick={() => onViewModeChange('grid')}
        >
          <IconGrid className="h-4 w-4" aria-hidden />
        </button>
        <button
          type="button"
          className={cn(
            segBtn,
            viewMode === 'list' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900',
          )}
          disabled={disabled || viewMode === 'list'}
          aria-label={vs.list}
          aria-pressed={viewMode === 'list'}
          onClick={() => onViewModeChange('list')}
        >
          <IconList className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
