'use client';

import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';

import {
  type SystemColumnDef,
  type SystemColumnMeta,
  systemTableFeatures,
} from '@/shared/lib/system-table';

import { cn, EmptyState, ErrorState, Skeleton } from '@sunset/ui';
import {
  type ColumnSizingState,
  flexRender,
  type OnChangeFn,
  type RowData,
  type SortingState,
  useTable,
} from '@tanstack/react-table';

type CellAlign = 'left' | 'center' | 'right';

function resolveCellAlign<TData extends RowData>(
  columnDef: SystemColumnDef<TData, unknown>,
): CellAlign {
  const meta = (columnDef.meta as SystemColumnMeta | undefined) ?? undefined;
  if (meta?.align != null) {
    return meta.align;
  }
  /** 순번(No) 컬럼은 헤더와 동일하게 가운데 정렬 */
  if (columnDef.id === 'no') {
    return 'center';
  }
  return 'left';
}

function headerTextClass(align: CellAlign): string {
  if (align === 'right') {
    return 'text-right';
  }
  if (align === 'center') {
    return 'text-center';
  }
  return 'text-left';
}

function headerFlexJustify(align: CellAlign): string {
  if (align === 'right') {
    return 'justify-end';
  }
  if (align === 'center') {
    return 'justify-center';
  }
  return 'justify-start';
}

function SortGlyph({ sorted }: { readonly sorted: false | 'asc' | 'desc' }) {
  if (sorted === 'asc') {
    return (
      <ArrowUp
        aria-hidden
        className="h-3.5 w-3.5 shrink-0 text-foreground"
      />
    );
  }
  if (sorted === 'desc') {
    return (
      <ArrowDown
        aria-hidden
        className="h-3.5 w-3.5 shrink-0 text-foreground"
      />
    );
  }
  return (
    <ChevronsUpDown
      aria-hidden
      className="text-muted-foreground/40 group-hover:text-muted-foreground h-3.5 w-3.5 shrink-0 transition-colors"
    />
  );
}

type SystemDataTableProps<TData extends RowData> = Readonly<{
  data: readonly TData[];
  columns: SystemColumnDef<TData, unknown>[];
  getRowId?: (originalRow: TData, index: number) => string;
  sorting?: SortingState;
  onSortingChange?: (next: SortingState) => void;
  manualSorting?: boolean;
  /** 행이 없을 때 병합 셀에 표시 */
  emptyLabel?: string;
  /** 빈 상태 보조 설명 (예: 검색 조건을 바꿔 보세요) */
  emptyDescription?: string;
  /** 빈 상태 다음 행동 버튼 (새로 만들기·필터 초기화 등) */
  emptyAction?: ReactNode;
  /** 로딩 중이면 빈 셀 대신 스켈레톤 행 표시 */
  loading?: boolean;
  /** 오류 문구. 있으면 빈 셀 대신 오류 상태 표시 */
  error?: string | null;
  onRetry?: () => void;
  /**
   * 부모가 `flex` 남은 높이를 줄 때: 그리드가 세로로 남은 영역을 채우고, 행이 많으면 이 영역 안에서 스크롤.
   * (헤더는 스크롤 시 상단 고정)
   */
  fillHeight?: boolean;
  /** 루트(카드)에 추가 클래스 — 예: 목록 최소 높이(`min-h-[28rem]`) */
  className?: string;
}>;

/**
 * 시스템 관리 목록 공통: 컬럼 리사이즈·헤더 클릭 정렬.
 * 페이지네이션된 목록은 `manualSorting` + 외부 `sorting`으로 서버 정렬(전체 데이터 기준)을 쓰고,
 * 전체 행을 한 번에 받는 목록만 내부 정렬을 쓴다.
 * 가로 스크롤은 부모 `overflow-x-auto`로 처리.
 */
export function SystemDataTable<TData extends RowData>({
  data,
  columns,
  getRowId,
  sorting: externalSorting,
  onSortingChange,
  manualSorting = false,
  emptyLabel = '데이터가 없습니다.',
  emptyDescription,
  emptyAction,
  loading = false,
  error = null,
  onRetry,
  fillHeight = false,
  className,
}: SystemDataTableProps<TData>) {
  const [internalSorting, setInternalSorting] = useState<SortingState>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollHint, setScrollHint] = useState({
    canLeft: false,
    canRight: false,
  });
  // 우측 열이 잘려 있을 때 가로 스크롤 가능함을 그림자·힌트로 알린다.
  useEffect(() => {
    const el = scrollRef.current;
    if (el == null) {
      return;
    }
    const sync = () => {
      const max = el.scrollWidth - el.clientWidth;
      setScrollHint({
        canLeft: el.scrollLeft > 4,
        canRight: max > 4 && el.scrollLeft < max - 4,
      });
    };
    sync();
    el.addEventListener('scroll', sync, { passive: true });
    const ro =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(sync);
    ro?.observe(el);
    return () => {
      el.removeEventListener('scroll', sync);
      ro?.disconnect();
    };
  }, [data, columns]);
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({});
  const sorting = externalSorting ?? internalSorting;
  const handleSortingChange: OnChangeFn<SortingState> = (updaterOrValue) => {
    const nextSorting =
      typeof updaterOrValue === 'function'
        ? updaterOrValue(sorting)
        : updaterOrValue;
    if (onSortingChange != null) {
      onSortingChange(nextSorting);
      return;
    }
    setInternalSorting(nextSorting);
  };

  /** data 참조가 렌더마다 바뀌면 table-core가 매번 setOptions → 상태 갱신 루프 유발 가능 */
  const tableData = useMemo(() => [...data], [data]);

  const optionalGetRowId =
    getRowId === undefined || getRowId === null ? {} : { getRowId };

  const table = useTable({
    features: systemTableFeatures,
    data: tableData,
    columns,
    state: { sorting, columnSizing },
    onSortingChange: handleSortingChange,
    onColumnSizingChange: setColumnSizing,
    manualSorting,
    columnResizeMode: 'onChange',
    enableColumnResizing: true,
    defaultColumn: {
      minSize: 72,
      size: 140,
      maxSize: 2400,
    },
    ...optionalGetRowId,
  });

  // 열 너비는 정의된 크기를 그대로 지킨다. 컨테이너보다 넓으면 열을 압축하지 않고
  // 표 최소 너비를 컬럼 합계로 잡아 내부 가로 스크롤로 넘긴다(헤더 겹침·말줄임 방지).
  const totalSize = table.getTotalSize();
  // 헤더는 회색(muted) 단일 표면. 다크 헤더·앰버 라인·지브라는 쓰지 않는다.
  /** 가로 정렬은 컬럼 `meta.align` · `resolveCellAlign`과 맞춤 */
  const thBase =
    'h-9 overflow-hidden border-b border-border bg-muted px-3 text-[13px] font-medium text-muted-foreground whitespace-nowrap';
  const thPosition = fillHeight ? 'sticky top-0 z-[1]' : 'relative';
  /** max-w-0: 셀 내 truncate/ellipsis가 컬럼 너비를 따르도록 (table-layout 고정과 함께 사용) */
  const leafColumnCount = Math.max(table.getVisibleLeafColumns().length, 1);
  let emptyCellState = (
    <EmptyState
      compact
      title={emptyLabel}
      description={emptyDescription}
      action={emptyAction}
    />
  );
  if (error && !loading) {
    emptyCellState = <ErrorState compact title={error} onRetry={onRetry} />;
  }
  const tdBase =
    'max-w-0 overflow-hidden border-b border-border px-3 py-2 align-middle text-[13px] leading-snug tabular-nums text-foreground whitespace-nowrap [&>*]:max-w-full [&>*]:overflow-hidden [&>*]:text-ellipsis [&_button]:shrink-0 [&_button]:whitespace-nowrap';
  const hasRows = table.getRowModel().rows.length > 0;
  let bodyState: 'rows' | 'loading' | 'empty' = 'empty';
  if (hasRows) bodyState = 'rows';
  else if (loading) bodyState = 'loading';

  return (
    <div
      className={cn(
        'border-border bg-card relative rounded-lg border',
        fillHeight
          ? 'flex min-h-0 flex-1 flex-col overflow-hidden'
          : 'overflow-hidden',
        className,
      )}
    >
      {scrollHint.canLeft ? (
        <div
          className="from-foreground/10 pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r to-transparent"
          aria-hidden
        />
      ) : null}
      {scrollHint.canRight ? (
        <div
          className="from-foreground/10 pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l to-transparent"
          aria-hidden
        />
      ) : null}
      <div
        ref={scrollRef}
        className={cn(
          // 빈 상태 안내 폭 계산(100cqw)용 컨테이너 지정
          '[container-type:inline-size]',
          fillHeight ? 'min-h-0 flex-1 overflow-auto' : 'overflow-x-auto',
        )}
      >
        <table
          aria-busy={loading || undefined}
          className="w-full table-fixed border-collapse text-left text-xs"
          style={{
            width: '100%',
            // 좁은 화면에서 열이 뭉개지지 않도록 컬럼 너비 합계를 최소 폭으로 두고 가로 스크롤로 넘긴다.
            minWidth: totalSize,
          }}
        >
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();
                  const hAlign = resolveCellAlign(header.column.columnDef);
                  const hText = headerTextClass(hAlign);
                  const hJustify = headerFlexJustify(hAlign);
                  const isSelectCol = header.column.id === 'select';
                  let ariaSort: 'ascending' | 'descending' | 'none' | undefined;
                  if (canSort) {
                    ariaSort = 'none';
                    if (sorted === 'asc') ariaSort = 'ascending';
                    else if (sorted === 'desc') ariaSort = 'descending';
                  }
                  let sortTitle = '눌러서 정렬';
                  if (sorted === 'asc')
                    sortTitle = '오름차순 정렬 중 — 눌러서 내림차순으로';
                  else if (sorted === 'desc')
                    sortTitle = '내림차순 정렬 중 — 눌러서 정렬 해제';
                  return (
                    <th
                      key={header.id}
                      colSpan={header.colSpan}
                      aria-sort={ariaSort}
                      className={cn(
                        thBase,
                        thPosition,
                        hText,
                        sorted ? 'text-foreground font-semibold' : null,
                        isSelectCol ? 'px-1' : null,
                      )}
                      style={{ width: header.getSize() }}
                    >
                      {header.isPlaceholder ? null : (
                        <>
                          <div
                            className={cn(
                              'flex items-center gap-1',
                              isSelectCol ? null : 'pr-1',
                              hJustify,
                            )}
                          >
                            {canSort ? (
                              <button
                                type="button"
                                title={sortTitle}
                                className={cn(
                                  'group hover:text-foreground focus-visible:ring-ring/40 inline-flex max-w-full items-center gap-1 rounded-sm whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none',
                                  hText,
                                  hJustify,
                                )}
                                onClick={header.column.getToggleSortingHandler()}
                              >
                                {flexRender(
                                  header.column.columnDef.header,
                                  header.getContext(),
                                )}
                                <SortGlyph sorted={sorted} />
                              </button>
                            ) : (
                              <span
                                className={cn(
                                  'inline-flex max-w-full whitespace-nowrap',
                                  hText,
                                  hJustify,
                                )}
                              >
                                {flexRender(
                                  header.column.columnDef.header,
                                  header.getContext(),
                                )}
                              </span>
                            )}
                          </div>
                          {header.column.getCanResize() ? (
                            <button
                              type="button"
                              tabIndex={-1}
                              aria-label="컬럼 너비 조절"
                              onMouseDown={header.getResizeHandler()}
                              onTouchStart={header.getResizeHandler()}
                              className={cn(
                                'absolute top-0 right-0 z-10 h-full w-1 cursor-col-resize touch-none select-none',
                                'border-0 bg-transparent p-0 hover:bg-ring/40',
                                header.column.getIsResizing() &&
                                  'bg-ring/60',
                              )}
                            />
                          ) : null}
                        </>
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {bodyState === 'rows'
              ? table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    className={cn(
                      'bg-card hover:bg-muted/40 [&>td]:border-border transition-colors [&>td]:border-b last:[&>td]:border-b-0',
                    )}
                  >
                    {row.getVisibleCells().map((cell) => {
                      const align = resolveCellAlign(cell.column.columnDef);
                      let tdAlignClass = 'text-left';
                      if (align === 'right') {
                        tdAlignClass = 'text-right';
                      } else if (align === 'center') {
                        tdAlignClass = 'text-center';
                      }
                      // 셀 안쪽 콘텐츠는 "전체 셀 폭" 기준으로 정렬되도록 w-full을 부여한다.
                      // (mx-auto 기반 정렬은 inline/가변폭 콘텐츠에서 중앙이 어긋나 보일 수 있음)
                      let contentAlignClass = 'w-full text-left';
                      if (align === 'right') {
                        contentAlignClass = 'w-full text-right';
                      } else if (align === 'center') {
                        contentAlignClass = 'w-full text-center';
                      }
                      const isSelectCol = cell.column.id === 'select';
                      return (
                        <td
                          key={cell.id}
                          className={cn(
                            tdBase,
                            tdAlignClass,
                            isSelectCol ? 'px-1' : null,
                          )}
                          style={{ width: cell.column.getSize() }}
                        >
                          <div
                            className={cn(
                              'max-w-full min-w-0',
                              contentAlignClass,
                            )}
                          >
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))
              : null}
            {bodyState === 'loading'
              ? Array.from({ length: 6 }, (_, r) => (
                  <tr key={`skeleton-${r}`} className="bg-card" aria-hidden>
                    {table.getVisibleLeafColumns().map((column, c) => (
                      <td key={column.id} className={cn(tdBase, 'py-2.5')}>
                        <Skeleton
                          className={cn(
                            'h-3.5',
                            ['w-3/4', 'w-1/2', 'w-2/3', 'w-1/3'][(r + c) % 4],
                          )}
                        />
                      </td>
                    ))}
                  </tr>
                ))
              : null}
            {bodyState === 'empty' ? (
              <tr className="bg-card">
                <td
                  colSpan={leafColumnCount}
                  className={cn(
                    tdBase,
                    // sticky 래퍼가 가로 스크롤을 따라오려면 셀 overflow가 visible이어야 한다
                    'overflow-visible align-middle whitespace-normal [&>*]:overflow-visible [&>*]:text-clip',
                    fillHeight && 'min-h-[min(50vh,24rem)]',
                  )}
                >
                  {/* 표 전체 최소너비 기준 가운데 정렬이면 좁은 화면에서 안내가 스크롤 영역 밖에 위치한다.
                      보이는 영역 폭(100cqw)으로 제한해 sticky로 고정한다. */}
                  <div className="sticky left-0 w-[calc(100cqw-1rem)]">
                    {emptyCellState}
                  </div>
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {scrollHint.canLeft || scrollHint.canRight ? (
        // 안내 알약은 마지막 행을 덮지 않도록 표 아래 전용 띠에 둔다.
        // 끝까지 스크롤해도 띠 높이는 유지해 레이아웃이 튀지 않게 한다.
        <div
          className="border-border flex shrink-0 items-center justify-end border-t px-2 py-1.5"
          aria-hidden={!scrollHint.canRight}
        >
          <span
            className={cn(
              'inline-flex max-w-full items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-muted-foreground',
              !scrollHint.canRight && 'invisible',
            )}
          >
            가로로 스크롤
            <span aria-hidden>→</span>
          </span>
        </div>
      ) : null}
    </div>
  );
}
