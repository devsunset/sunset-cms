import {
  type CellContext,
  type ColumnDef,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createSortedRowModel,
  metaHelper,
  type RowData,
  rowSortingFeature,
  sortFns,
  tableFeatures,
} from '@tanstack/react-table';

/**
 * TanStack Table v9: 기능(features)을 명시적으로 등록해야 한다.
 * 시스템 목록(SystemDataTable)이 쓰는 정렬·컬럼 크기/리사이즈·표시 기능만 등록한다.
 * 컬럼 정의는 이 features 기준으로 타입을 잡아야 하므로 SystemColumnDef를 쓴다.
 */
export type SystemColumnMeta = {
  align?: 'left' | 'center' | 'right';
  canOpenDetail?: boolean;
};

export const systemTableFeatures = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns,
  columnSizingFeature,
  columnResizingFeature,
  columnVisibilityFeature,
  columnMeta: metaHelper<SystemColumnMeta>(),
});

export type SystemTableFeatures = typeof systemTableFeatures;

export type SystemColumnDef<TData extends RowData, TValue = unknown> = ColumnDef<
  SystemTableFeatures,
  TData,
  TValue
>;

export type SystemCellContext<TData extends RowData, TValue = unknown> = CellContext<
  SystemTableFeatures,
  TData,
  TValue
>;
