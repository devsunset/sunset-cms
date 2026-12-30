/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * Lexical Playground TableHoverActionsV2Plugin 이식 — DropDown은 로컬 메뉴로 대체.
 */
/* eslint-disable security/detect-object-injection -- Lexical 테이블 그리드/이벤트 타겟 인덱싱(Playground와 동일) */

'use client';

import { type JSX, type ReactPortal, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  $getChildCaret,
  $getNearestNodeFromDOMNode,
  $getSiblingCaret,
  type EditorThemeClasses,
  isHTMLElement,
  type LexicalEditor,
} from 'lexical';
import { ArrowDownUp, GripVertical, Plus } from 'lucide-react';

import { getThemeSelector } from './utils/get-theme-selector';
import { $isSimpleTable, $moveTableColumn } from './utils/lexical-table-simple-move';

import {
  draggable,
  dropTargetForElements,
  type ElementDragPayload,
} from '@atlaskit/pragmatic-drag-and-drop/element/adapter';
import {
  autoUpdate,
  offset,
  shift,
  useFloating,
  type VirtualElement,
} from '@floating-ui/react';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useLexicalEditable } from '@lexical/react/useLexicalEditable';
import {
  $computeTableMapSkipCellCheck,
  $insertTableColumnAtSelection,
  $insertTableRowAtSelection,
  $isTableCellNode,
  $isTableNode,
  $isTableRowNode,
} from '@lexical/table';
import { cn } from '@sunset/ui';

const INDICATOR_SIZE_PX = 18;
const SIDE_INDICATOR_SIZE_PX = 18;
const TOP_BUTTON_OVERHANG = INDICATOR_SIZE_PX / 2;
const LEFT_BUTTON_OVERHANG = SIDE_INDICATOR_SIZE_PX / 2;

const FLOAT_BTN =
  'box-border z-10 flex h-[18px] w-[18px] shrink-0 cursor-pointer items-center justify-center rounded border border-border bg-background text-foreground shadow-sm transition-opacity duration-75 hover:bg-muted';

function getTableFromMouseEvent(
  event: MouseEvent,
  getTheme: () => EditorThemeClasses | null | undefined,
): {
  isOutside: boolean;
  tableElement: HTMLTableElement | null;
} {
  if (!isHTMLElement(event.target)) {
    return { isOutside: true, tableElement: null };
  }

  const cellSelector = `td${getThemeSelector(getTheme, 'tableCell')}, th${getThemeSelector(getTheme, 'tableCell')}`;
  const cell = event.target.closest<HTMLTableCellElement>(cellSelector);
  const tableElement = cell?.closest<HTMLTableElement>('table') ?? null;

  return {
    isOutside: tableElement == null,
    tableElement,
  };
}

function getClosestTopCellPosition(
  tableElement: HTMLTableElement,
  clientX: number,
): { centerX: number; top: number; cell: HTMLTableCellElement } | null {
  const firstRow = tableElement.rows[0];
  if (!firstRow) {
    return null;
  }

  let closest: {
    cell: HTMLTableCellElement;
    centerX: number;
    top: number;
  } | null = null;
  let smallestDelta = Number.POSITIVE_INFINITY;

  for (const cell of Array.from(firstRow.cells)) {
    const rect = cell.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const delta = Math.abs(centerX - clientX);
    if (delta < smallestDelta) {
      smallestDelta = delta;
      closest = { cell, centerX, top: rect.top };
    }
  }

  return closest;
}

function isTableFromEditor(
  tableElement: HTMLTableElement | null,
  editor: ReturnType<typeof useLexicalComposerContext>[0],
): boolean {
  const root = editor.getRootElement();
  return !!root && !!tableElement && root.contains(tableElement);
}

type ColumnDragData = {
  columnIndex: number;
  tableKey: string | null;
  type: 'table-column';
};

type DropIndicatorState = {
  edge: 'left' | 'right';
  height: number;
  left: number;
  top: number;
};

function getBoundaryIndex(cell: HTMLTableCellElement, clientX: number): number {
  const rect = cell.getBoundingClientRect();
  const isRightHalf = clientX > rect.left + rect.width / 2;
  const cellIndex = cell.cellIndex ?? 0;
  return cellIndex + (isRightHalf ? 1 : 0);
}

function getDropIndicatorState(
  headerRow: HTMLTableRowElement,
  tableRect: DOMRect,
  boundaryIndex: number,
): DropIndicatorState | null {
  const cellCount = headerRow.cells.length;
  if (cellCount === 0) {
    return null;
  }
  const clampedIndex = Math.max(0, Math.min(boundaryIndex, cellCount));
  if (clampedIndex === 0) {
    const firstRect = headerRow.cells[0].getBoundingClientRect();
    return {
      edge: 'left',
      height: tableRect.height,
      left: firstRect.left,
      top: tableRect.top,
    };
  }
  if (clampedIndex === cellCount) {
    const lastRect = headerRow.cells[cellCount - 1].getBoundingClientRect();
    return {
      edge: 'right',
      height: tableRect.height,
      left: lastRect.right,
      top: tableRect.top,
    };
  }
  const targetRect = headerRow.cells[clampedIndex].getBoundingClientRect();
  return {
    edge: 'left',
    height: tableRect.height,
    left: targetRect.left,
    top: tableRect.top,
  };
}

function isColumnDrag(
  source: ElementDragPayload,
  tableKey: string | null,
): source is ElementDragPayload & { data: ColumnDragData } {
  const data = source?.data as ColumnDragData | undefined;
  return data?.type === 'table-column' && data.tableKey === tableKey;
}

function getTableKey(tableElement: HTMLTableElement | null): string | null {
  return tableElement?.dataset.lexicalKey ?? null;
}

function applyColumnMoveAfterDrop(
  editor: LexicalEditor,
  targetTable: HTMLTableElement,
  data: ColumnDragData,
  boundaryIndex: number,
): void {
  editor.update(() => {
    const tableNode = $getNearestNodeFromDOMNode(targetTable);
    if (!$isTableNode(tableNode)) {
      return;
    }
    const columnCount = tableNode.getColumnCount();
    const clampedBoundary = Math.max(0, Math.min(boundaryIndex, columnCount));
    const startIndex = data.columnIndex;
    if (
      clampedBoundary === startIndex ||
      clampedBoundary === startIndex + 1 ||
      startIndex < 0 ||
      startIndex >= columnCount
    ) {
      return;
    }
    const finishIndex = clampedBoundary > startIndex ? clampedBoundary - 1 : clampedBoundary;
    $moveTableColumn(tableNode, startIndex, finishIndex);
  });
}

function TableHoverActionsV2({
  anchorElem,
}: Readonly<{
  anchorElem: HTMLElement;
}>): JSX.Element | null {
  const [editor, { getTheme }] = useLexicalComposerContext();
  const isEditable = useLexicalEditable();
  const [isVisible, setIsVisible] = useState(false);
  const [isLeftVisible, setIsLeftVisible] = useState(false);
  const virtualRef = useRef<VirtualElement>({
    getBoundingClientRect: () => new DOMRect(),
  });
  const leftVirtualRef = useRef<VirtualElement>({
    getBoundingClientRect: () => new DOMRect(),
  });
  const floatingElemRef = useRef<HTMLElement | null>(null);
  const leftFloatingElemRef = useRef<HTMLElement | null>(null);
  const dragHandleRef = useRef<HTMLButtonElement | null>(null);
  const hoveredLeftCellRef = useRef<HTMLTableCellElement | null>(null);
  const hoveredTopCellRef = useRef<HTMLTableCellElement | null>(null);
  const dropIndicatorCleanupRef = useRef<Array<() => void>>([]);
  const [hoveredTable, setHoveredTable] = useState<HTMLTableElement | null>(null);
  const [hoveredColumnIndex, setHoveredColumnIndex] = useState<number | null>(null);
  const [canReorder, setCanReorder] = useState(false);
  const [dropIndicatorState, setDropIndicatorState] = useState<DropIndicatorState | null>(null);
  const [sortOpen, setSortOpen] = useState(false);
  const sortMenuRef = useRef<HTMLDivElement | null>(null);

  const { refs, floatingStyles, update } = useFloating({
    middleware: [
      offset({ mainAxis: -TOP_BUTTON_OVERHANG }),
      shift({
        padding: 8,
      }),
    ],
    placement: 'top',
    strategy: 'fixed',
    whileElementsMounted: autoUpdate,
  });

  const {
    refs: leftRefs,
    floatingStyles: leftFloatingStyles,
    update: updateLeft,
  } = useFloating({
    middleware: [
      offset({ mainAxis: -LEFT_BUTTON_OVERHANG }),
      shift({
        padding: 8,
      }),
    ],
    placement: 'left',
    strategy: 'fixed',
    whileElementsMounted: autoUpdate,
  });

  useEffect(() => {
    if (!sortOpen) {
      return;
    }
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target;
      if (
        sortMenuRef.current &&
        t instanceof Node &&
        sortMenuRef.current.contains(t)
      ) {
        return;
      }
      setSortOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [sortOpen]);

  useEffect(() => {
    if (!isEditable) {
      return;
    }

    const handleMouseMove = (event: MouseEvent) => {
      if (
        (floatingElemRef.current &&
          event.target instanceof Node &&
          floatingElemRef.current.contains(event.target)) ||
        (leftFloatingElemRef.current &&
          event.target instanceof Node &&
          leftFloatingElemRef.current.contains(event.target))
      ) {
        return;
      }

      const { tableElement, isOutside } = getTableFromMouseEvent(event, getTheme);

      if (
        isOutside ||
        tableElement == null ||
        (anchorElem && !anchorElem.contains(tableElement))
      ) {
        setIsVisible(false);
        setIsLeftVisible(false);
        setHoveredTable(null);
        setHoveredColumnIndex(null);
        setDropIndicatorState(null);
        return;
      }

      const cellSelector = `td${getThemeSelector(getTheme, 'tableCell')}, th${getThemeSelector(getTheme, 'tableCell')}`;
      const hoveredCell = isHTMLElement(event.target)
        ? event.target.closest<HTMLTableCellElement>(cellSelector)
        : null;

      if (!hoveredCell) {
        setIsVisible(false);
        setIsLeftVisible(false);
        hoveredTopCellRef.current = null;
        hoveredLeftCellRef.current = null;
        return;
      }

      const rowIndex =
        hoveredCell.parentElement instanceof HTMLTableRowElement
          ? hoveredCell.parentElement.rowIndex
          : -1;
      const colIndex = hoveredCell.cellIndex ?? -1;

      const closestTopCell = getClosestTopCellPosition(tableElement, event.clientX);

      if (closestTopCell && rowIndex === 0) {
        hoveredTopCellRef.current = closestTopCell.cell;
        setHoveredTable(tableElement);
        setHoveredColumnIndex(closestTopCell.cell.cellIndex ?? null);
        virtualRef.current.getBoundingClientRect = () =>
          new DOMRect(closestTopCell.centerX, closestTopCell.top, 0, 0);
        refs.setPositionReference(virtualRef.current);
        setIsVisible(true);
        update?.();
      } else {
        setIsVisible(false);
        hoveredTopCellRef.current = null;
        setHoveredTable(null);
        setHoveredColumnIndex(null);
      }

      const tableRect = tableElement.getBoundingClientRect();
      if (colIndex === 0) {
        const { top, height } = hoveredCell.getBoundingClientRect();
        const centerY = top + height / 2;
        hoveredLeftCellRef.current = hoveredCell;
        leftVirtualRef.current.getBoundingClientRect = () =>
          new DOMRect(tableRect.left, centerY, 0, 0);
        leftRefs.setPositionReference(leftVirtualRef.current);
        setIsLeftVisible(true);
        updateLeft?.();
      } else {
        setIsLeftVisible(false);
        hoveredLeftCellRef.current = null;
      }
    };

    document.addEventListener('mousemove', handleMouseMove);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      setIsVisible(false);
      setIsLeftVisible(false);
    };
  }, [anchorElem, getTheme, isEditable, leftRefs, refs, update, updateLeft]);

  useEffect(() => {
    const handleMouseLeave = (event: MouseEvent) => {
      const nextTarget = event.relatedTarget;
      if (nextTarget && floatingElemRef.current?.contains(nextTarget as Node)) {
        return;
      }
      if (nextTarget && leftFloatingElemRef.current?.contains(nextTarget as Node)) {
        return;
      }
      setIsVisible(false);
      setIsLeftVisible(false);
    };

    return editor.registerRootListener((rootElement) => {
      if (rootElement) {
        rootElement.addEventListener('mouseleave', handleMouseLeave);
        return () => rootElement.removeEventListener('mouseleave', handleMouseLeave);
      }
    });
  }, [editor]);

  useEffect(() => {
    if (!hoveredTable) {
      setCanReorder(false);
      return;
    }
    if (!isTableFromEditor(hoveredTable, editor)) {
      setCanReorder(false);
      return;
    }
    editor.getEditorState().read(
      () => {
        const tableNode = $getNearestNodeFromDOMNode(hoveredTable);
        setCanReorder($isTableNode(tableNode) && $isSimpleTable(tableNode));
      },
      { editor },
    );
  }, [editor, hoveredTable]);

  useEffect(() => {
    const handle = dragHandleRef.current;
    const tableElement = hoveredTable;
    const columnIndex = hoveredColumnIndex;
    if (!handle || tableElement == null || columnIndex == null || !canReorder) {
      return;
    }

    const cleanup = draggable({
      canDrag: () => canReorder,
      element: handle,
      getInitialData: () => ({
        columnIndex,
        tableKey: getTableKey(tableElement),
        type: 'table-column',
      }),
      onDrop: () => setDropIndicatorState(null),
    });

    return cleanup;
  }, [canReorder, hoveredColumnIndex, hoveredTable]);

  useEffect(() => {
    dropIndicatorCleanupRef.current.forEach((cleanup) => cleanup());
    dropIndicatorCleanupRef.current = [];
    if (!hoveredTable || !canReorder) {
      return;
    }
    const headerRow = hoveredTable.rows[0];
    if (!headerRow) {
      return;
    }
    if (!isTableFromEditor(hoveredTable, editor)) {
      return;
    }
    const tableKey = getTableKey(hoveredTable);
    const registerDropTarget = (cell: HTMLTableCellElement) =>
      dropTargetForElements({
        canDrop: ({ source }) => isColumnDrag(source, tableKey),
        element: cell,
        getData: ({ input }) => ({
          boundaryIndex: getBoundaryIndex(cell, input.clientX),
        }),
        onDrag: ({ location, source }) => {
          if (!isColumnDrag(source, tableKey)) {
            return;
          }
          const boundaryIndex = getBoundaryIndex(
            cell,
            location.current.input.clientX,
          );
          const tableRect = hoveredTable.getBoundingClientRect();
          setDropIndicatorState(
            getDropIndicatorState(headerRow, tableRect, boundaryIndex),
          );
        },
        onDragEnter: ({ location, source }) => {
          if (!isColumnDrag(source, tableKey)) {
            return;
          }
          const boundaryIndex = getBoundaryIndex(
            cell,
            location.current.input.clientX,
          );
          const tableRect = hoveredTable.getBoundingClientRect();
          setDropIndicatorState(
            getDropIndicatorState(headerRow, tableRect, boundaryIndex),
          );
        },
        onDragLeave: () => setDropIndicatorState(null),
        onDrop: ({ location, source }) => {
          setDropIndicatorState(null);
          const data = (source?.data ?? {}) as ColumnDragData;
          if (data.columnIndex == null) {
            return;
          }
          const boundaryIndex = getBoundaryIndex(
            cell,
            location.current.input.clientX,
          );
          const targetTable = cell.closest('table');
          if (!isHTMLElement(targetTable) || !isColumnDrag(source, tableKey)) {
            return;
          }
          applyColumnMoveAfterDrop(editor, targetTable, data, boundaryIndex);
        },
      });

    dropIndicatorCleanupRef.current = Array.from(headerRow.cells).map((cell) =>
      registerDropTarget(cell),
    );

    return () => {
      dropIndicatorCleanupRef.current.forEach((cleanup) => cleanup());
      dropIndicatorCleanupRef.current = [];
      setDropIndicatorState(null);
    };
  }, [canReorder, editor, hoveredTable]);

  if (!isEditable) {
    return null;
  }

  const handleAddColumn = () => {
    const targetCell = hoveredTopCellRef.current;
    if (!targetCell) {
      return;
    }
    editor.update(() => {
      const maybeCellNode = $getNearestNodeFromDOMNode(targetCell);
      if ($isTableCellNode(maybeCellNode)) {
        maybeCellNode.selectEnd();
        $insertTableColumnAtSelection();
      }
    });
  };

  const handleAddRow = () => {
    const targetCell = hoveredLeftCellRef.current;
    if (!targetCell) {
      return;
    }
    editor.update(() => {
      const maybeCellNode = $getNearestNodeFromDOMNode(targetCell);
      if ($isTableCellNode(maybeCellNode)) {
        maybeCellNode.selectEnd();
        $insertTableRowAtSelection();
      }
    });
  };

  /** Playground와 동일: 'desc' → 오름차순(localeCompare), 'asc' → 내림차순 */
  const handleSortColumn = (direction: 'asc' | 'desc') => {
    const targetCell = hoveredTopCellRef.current;
    if (!targetCell) {
      return;
    }

    editor.update(() => {
      const cellNode = $getNearestNodeFromDOMNode(targetCell);
      if (!$isTableCellNode(cellNode)) {
        return;
      }

      const rowNode = cellNode.getParent();
      if (!rowNode || !$isTableRowNode(rowNode)) {
        return;
      }

      const tableNode = rowNode.getParent();
      if (!$isTableNode(tableNode) || !$isSimpleTable(tableNode)) {
        return;
      }

      const colIndex = cellNode.getIndexWithinParent();
      const rows = tableNode.getChildren().filter($isTableRowNode);

      const [tableMap] = $computeTableMapSkipCellCheck(tableNode, cellNode, cellNode);

      const headerCell = tableMap[0]?.[colIndex]?.cell;
      const shouldSkipTopRow = headerCell?.hasHeader() ?? false;

      const sortableRows = shouldSkipTopRow ? rows.slice(1) : rows;

      if (sortableRows.length <= 1) {
        return;
      }

      sortableRows.sort((a, b) => {
        const aRowIndex = rows.indexOf(a);
        const bRowIndex = rows.indexOf(b);

        const aMapRow = tableMap[aRowIndex] ?? [];
        const bMapRow = tableMap[bRowIndex] ?? [];

        const aCellValue = aMapRow[colIndex];
        const bCellValue = bMapRow[colIndex];

        const aText = aCellValue?.cell.getTextContent() ?? '';
        const bText = bCellValue?.cell.getTextContent() ?? '';
        const result = aText.localeCompare(bText, undefined, { numeric: true });
        return direction === 'asc' ? -result : result;
      });

      const insertionCaret = shouldSkipTopRow
        ? $getSiblingCaret(rows[0], 'next')
        : $getChildCaret(tableNode, 'next');

      insertionCaret?.splice(0, sortableRows);
    });
    setSortOpen(false);
  };

  return (
    <>
      <div
        ref={(node) => {
          floatingElemRef.current = node;
          refs.setFloating(node);
        }}
        style={{
          ...floatingStyles,
          opacity: isVisible ? 1 : 0,
        }}
        className="relative z-20 flex items-center gap-1"
      >
        <button
          ref={dragHandleRef}
          className={cn(FLOAT_BTN, canReorder ? 'cursor-grab active:cursor-grabbing' : 'cursor-not-allowed opacity-50')}
          aria-label="열 순서를 드래그하여 변경"
          type="button"
          disabled={!canReorder}
        >
          <GripVertical className="h-3 w-3" aria-hidden />
        </button>
        <div className="relative" ref={sortMenuRef}>
          <button
            className={cn(FLOAT_BTN)}
            aria-label="열 정렬"
            type="button"
            onClick={() => setSortOpen((o) => !o)}
          >
            <ArrowDownUp className="h-3 w-3" aria-hidden />
          </button>
          {sortOpen ? (
            <div
              className="absolute left-0 top-full z-50 mt-0.5 min-w-[9rem] rounded-md border border-border bg-popover py-0.5 text-popover-foreground shadow-md"
              role="menu"
            >
              <button
                className="block w-full px-3 py-1.5 text-left text-xs hover:bg-muted"
                role="menuitem"
                type="button"
                onClick={() => handleSortColumn('desc')}
              >
                오름차순
              </button>
              <button
                className="block w-full px-3 py-1.5 text-left text-xs hover:bg-muted"
                role="menuitem"
                type="button"
                onClick={() => handleSortColumn('asc')}
              >
                내림차순
              </button>
            </div>
          ) : null}
        </div>
        <button
          className={cn(FLOAT_BTN)}
          aria-label="열 추가"
          type="button"
          onClick={handleAddColumn}
        >
          <Plus className="h-3 w-3" aria-hidden />
        </button>
      </div>
      <button
        ref={(node) => {
          leftFloatingElemRef.current = node;
          leftRefs.setFloating(node);
        }}
        style={{
          ...leftFloatingStyles,
          opacity: isLeftVisible ? 1 : 0,
        }}
        className={cn(FLOAT_BTN, 'z-20')}
        aria-label="행 추가"
        type="button"
        onClick={handleAddRow}
      >
        <Plus className="h-3 w-3" aria-hidden />
      </button>
      {dropIndicatorState ? (
        <div
          className={cn(
            'pointer-events-none fixed z-20 w-0.5 rounded-sm bg-primary shadow-sm',
            dropIndicatorState.edge === 'left' ? '-translate-x-px' : 'translate-x-px',
          )}
          style={{
            height: dropIndicatorState.height,
            left: dropIndicatorState.left,
            top: dropIndicatorState.top,
          }}
        />
      ) : null}
    </>
  );
}

export function LexicalTableHoverActionsV2Plugin({
  anchorEl,
}: Readonly<{
  anchorEl: HTMLElement | null;
}>): ReactPortal | null {
  const isEditable = useLexicalEditable();

  if (!isEditable || anchorEl == null) {
    return null;
  }

  return createPortal(<TableHoverActionsV2 anchorElem={anchorEl} />, anchorEl);
}
