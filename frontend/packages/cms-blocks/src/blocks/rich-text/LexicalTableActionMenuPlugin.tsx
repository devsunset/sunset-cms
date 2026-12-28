/**
 * Lexical Playground `TableActionMenuPlugin` 기반 — 셀 우측 상단 ⋁ 메뉴(병합, 배경색, 행/열 삽입·삭제 등).
 * @see https://github.com/facebook/lexical/tree/main/packages/lexical-playground/src/plugins/TableActionMenuPlugin
 */
/* eslint-disable security/detect-object-injection -- 테이블 그리드 맵 인덱싱(Lexical Playground와 동일) */
'use client';

import { type JSX, type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { HexColorPicker } from 'react-colorful';
import { createPortal } from 'react-dom';
import type { ElementNode, LexicalEditor, RangeSelection } from 'lexical';
import {
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  $isTextNode,
  $setSelection,
  COMMAND_PRIORITY_CRITICAL,
  getDOMSelection,
  isDOMNode,
  SELECTION_CHANGE_COMMAND,
} from 'lexical';
import { ChevronDown } from 'lucide-react';

import { tryResolveTableDom } from './lexical-table-dom';
import { LexicalTableActionMenuErrorBoundary } from './LexicalTableActionMenuErrorBoundary';

import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useLexicalEditable } from '@lexical/react/useLexicalEditable';
import {
  $computeTableMapSkipCellCheck,
  $deleteTableColumnAtSelection,
  $deleteTableRowAtSelection,
  $getTableCellNodeFromLexicalNode,
  $getTableColumnIndexFromTableCellNode,
  $getTableNodeFromLexicalNodeOrThrow,
  $getTableRowIndexFromTableCellNode,
  $insertTableColumnAtSelection,
  $insertTableRowAtSelection,
  $isTableCellNode,
  $isTableSelection,
  $mergeCells,
  $unmergeCell,
  getTableObserverFromTableElement,
  TableCellHeaderStates,
  TableCellNode,
  TableObserver,
  type TableSelection,
} from '@lexical/table';
import { mergeRegister } from '@lexical/utils';

function safeCellHeaderStyles(cell: TableCellNode): number {
  try {
    return cell.getHeaderStyles();
  } catch {
    return TableCellHeaderStates.NO_STATUS;
  }
}

function computeSelectionCount(selection: TableSelection): Readonly<{ columns: number; rows: number }> {
  const selectionShape = selection.getShape();
  return {
    columns: selectionShape.toX - selectionShape.fromX + 1,
    rows: selectionShape.toY - selectionShape.fromY + 1,
  };
}

function $canUnmerge(): boolean {
  const selection = $getSelection();
  if (
    ($isRangeSelection(selection) && !selection.isCollapsed()) ||
    ($isTableSelection(selection) && !selection.anchor.is(selection.focus)) ||
    (!$isRangeSelection(selection) && !$isTableSelection(selection))
  ) {
    return false;
  }
  const anchorNode = selection.anchor.getNode();
  const cell = $getTableCellNodeFromLexicalNode(anchorNode);
  if (!$isTableCellNode(cell)) {
    return false;
  }
  return cell.getColSpan() > 1 || cell.getRowSpan() > 1;
}

function $selectLastDescendant(node: ElementNode): void {
  const lastDescendant = node.getLastDescendant();
  if ($isTextNode(lastDescendant)) {
    lastDescendant.select();
  } else if ($isElementNode(lastDescendant)) {
    lastDescendant.selectEnd();
  } else if (lastDescendant !== null) {
    lastDescendant.selectNext();
  }
}

type TableCellActionMenuProps = Readonly<{
  contextRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  setIsMenuOpen: (isOpen: boolean) => void;
  tableCellNode: TableCellNode;
  cellMerge: boolean;
}>;

function normalizeHex(raw: string): string {
  const t = raw.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(t)) return t;
  return '#ffffff';
}

function TableActionMenu({
  onClose,
  tableCellNode: initialCell,
  setIsMenuOpen,
  contextRef,
  cellMerge,
}: TableCellActionMenuProps) {
  const [editor] = useLexicalComposerContext();
  const dropDownRef = useRef<HTMLDivElement | null>(null);
  const [tableCellNode, setTableCellNode] = useState(initialCell);
  const [selectionCounts, setSelectionCounts] = useState({ columns: 1, rows: 1 });
  const [canMergeCells, setCanMergeCells] = useState(false);
  const [canUnmergeCell, setCanUnmergeCell] = useState(false);
  /** ⋁ 클릭 시 포커스가 버튼으로 이동해 selection이 셀 밖이 될 수 있음 — triplet/selection에 의존하지 않음 */
  const [backgroundColor, setBackgroundColor] = useState(() => {
    try {
      return editor.getEditorState().read(() => initialCell.getLatest().getBackgroundColor() ?? '');
    } catch {
      return '';
    }
  });
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const [verticalSubOpen, setVerticalSubOpen] = useState(false);

  useEffect(() => {
    if (!colorPickerOpen) {
      return;
    }
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setColorPickerOpen(false);
      }
    };
    globalThis.addEventListener('keydown', onEscape);
    return () => globalThis.removeEventListener('keydown', onEscape);
  }, [colorPickerOpen]);

  useEffect(() => {
    return editor.registerMutationListener(
      TableCellNode,
      (nodeMutations) => {
        const nodeUpdated = nodeMutations.get(tableCellNode.getKey()) === 'updated';

        if (nodeUpdated) {
          try {
            editor.getEditorState().read(() => {
              const latest = tableCellNode.getLatest();
              const bg = latest.getBackgroundColor() ?? '';
              queueMicrotask(() => {
                setTableCellNode(latest);
                setBackgroundColor(bg);
              });
            });
          } catch (err) {
            console.error('[LexicalTableActionMenu] mutation listener', err);
          }
        }
      },
      { skipInitialization: true },
    );
  }, [editor, tableCellNode]);

  useEffect(() => {
    try {
      editor.getEditorState().read(() => {
        const selection = $getSelection();
        if ($isTableSelection(selection)) {
          const currentSelectionCounts = computeSelectionCount(selection);
          setSelectionCounts(currentSelectionCounts);
          const isCollapsedTableSelection = selection.anchor.is(selection.focus);
          setCanMergeCells(
            !isCollapsedTableSelection && (currentSelectionCounts.columns > 1 || currentSelectionCounts.rows > 1),
          );
        }
        setCanUnmergeCell($canUnmerge());
      });
    } catch (err) {
      console.error('[LexicalTableActionMenu] merge/unmerge state', err);
      setCanMergeCells(false);
      setCanUnmergeCell(false);
    }
  }, [editor]);

  useEffect(() => {
    const menuButtonElement = contextRef.current;
    const dropDownElement = dropDownRef.current;
    const rootElement = editor.getRootElement();

    if (menuButtonElement != null && dropDownElement != null && rootElement != null) {
      const rootEleRect = rootElement.getBoundingClientRect();
      const menuButtonRect = menuButtonElement.getBoundingClientRect();
      dropDownElement.style.opacity = '1';
      const dropDownElementRect = dropDownElement.getBoundingClientRect();
      const margin = 5;
      let leftPosition = menuButtonRect.right + margin;
      if (
        leftPosition + dropDownElementRect.width > globalThis.innerWidth ||
        leftPosition + dropDownElementRect.width > rootEleRect.right
      ) {
        const position = menuButtonRect.left - dropDownElementRect.width - margin;
        leftPosition = (position < 0 ? margin : position) + globalThis.scrollX;
      }
      dropDownElement.style.left = `${leftPosition + globalThis.scrollX}px`;

      let topPosition = menuButtonRect.top;
      if (topPosition + dropDownElementRect.height > globalThis.innerHeight) {
        const position = menuButtonRect.bottom - dropDownElementRect.height;
        topPosition = position < 0 ? margin : position;
      }
      dropDownElement.style.top = `${topPosition}px`;
    }
  }, [contextRef, dropDownRef, editor]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropDownRef.current != null &&
        contextRef.current != null &&
        isDOMNode(event.target) &&
        !dropDownRef.current.contains(event.target) &&
        !contextRef.current.contains(event.target)
      ) {
        setIsMenuOpen(false);
      }
    }

    globalThis.addEventListener('click', handleClickOutside);

    return () => globalThis.removeEventListener('click', handleClickOutside);
  }, [setIsMenuOpen, contextRef]);

  const clearTableSelection = useCallback(() => {
    editor.update(() => {
      if (tableCellNode.isAttached()) {
        const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);
        const tableElement = tryResolveTableDom(editor, tableNode);

        if (tableElement === null) {
          $setSelection(null);
          return;
        }

        const tableObserver = getTableObserverFromTableElement(tableElement);
        if (tableObserver !== null) {
          tableObserver.$clearHighlight();
        }

        tableNode.markDirty();
        setTableCellNode(tableCellNode.getLatest());
      }
      $setSelection(null);
    });
  }, [editor, tableCellNode]);

  const mergeTableCellsAtSelection = () => {
    editor.update(() => {
      const selection = $getSelection();
      if (!$isTableSelection(selection)) {
        return;
      }

      const nodes = selection.getNodes();
      const tableCells = nodes.filter($isTableCellNode);
      const targetCell = $mergeCells(tableCells);

      if (targetCell) {
        $selectLastDescendant(targetCell);
        onClose();
      }
    });
  };

  const unmergeTableCellsAtSelection = () => {
    editor.update(() => {
      $unmergeCell();
    });
    clearTableSelection();
  };

  const insertTableRowAtSelection = useCallback(
    (shouldInsertAfter: boolean) => {
      editor.update(() => {
        for (let i = 0; i < selectionCounts.rows; i++) {
          $insertTableRowAtSelection(shouldInsertAfter);
        }
        onClose();
      });
    },
    [editor, onClose, selectionCounts.rows],
  );

  const insertTableColumnAtSelection = useCallback(
    (shouldInsertAfter: boolean) => {
      editor.update(() => {
        for (let i = 0; i < selectionCounts.columns; i++) {
          $insertTableColumnAtSelection(shouldInsertAfter);
        }
        onClose();
      });
    },
    [editor, onClose, selectionCounts.columns],
  );

  const deleteTableRowAtSelection = useCallback(() => {
    editor.update(() => {
      $deleteTableRowAtSelection();
      onClose();
    });
  }, [editor, onClose]);

  const deleteTableAtSelection = useCallback(() => {
    editor.update(() => {
      const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);
      tableNode.remove();

      clearTableSelection();
      onClose();
    });
  }, [editor, tableCellNode, clearTableSelection, onClose]);

  const deleteTableColumnAtSelection = useCallback(() => {
    editor.update(() => {
      $deleteTableColumnAtSelection();
      onClose();
    });
  }, [editor, onClose]);

  const toggleTableRowIsHeader = useCallback(() => {
    editor.update(() => {
      const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);

      const tableRowIndex = $getTableRowIndexFromTableCellNode(tableCellNode);

      const [gridMap] = $computeTableMapSkipCellCheck(tableNode, null, null);

      const rowCells = new Set<TableCellNode>();

      const newStyle = tableCellNode.getHeaderStyles() ^ TableCellHeaderStates.ROW;

      const rowMap = gridMap[tableRowIndex];
      if (!rowMap) {
        return;
      }
      for (const mapCell of rowMap) {
        if (!mapCell?.cell) {
          continue;
        }

        if (!rowCells.has(mapCell.cell)) {
          rowCells.add(mapCell.cell);
          mapCell.cell.setHeaderStyles(newStyle, TableCellHeaderStates.ROW);
        }
      }
      clearTableSelection();
      onClose();
    });
  }, [editor, tableCellNode, clearTableSelection, onClose]);

  const toggleTableColumnIsHeader = useCallback(() => {
    editor.update(() => {
      const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);

      const tableColumnIndex = $getTableColumnIndexFromTableCellNode(tableCellNode);

      const [gridMap] = $computeTableMapSkipCellCheck(tableNode, null, null);

      const columnCells = new Set<TableCellNode>();
      const newStyle = tableCellNode.getHeaderStyles() ^ TableCellHeaderStates.COLUMN;

      for (const row of gridMap) {
        const mapCell = row[tableColumnIndex];

        if (!mapCell?.cell) {
          continue;
        }

        if (!columnCells.has(mapCell.cell)) {
          columnCells.add(mapCell.cell);
          mapCell.cell.setHeaderStyles(newStyle, TableCellHeaderStates.COLUMN);
        }
      }
      clearTableSelection();
      onClose();
    });
  }, [editor, tableCellNode, clearTableSelection, onClose]);

  const toggleRowStriping = useCallback(() => {
    editor.update(() => {
      if (tableCellNode.isAttached()) {
        const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);
        tableNode.setRowStriping(!tableNode.getRowStriping());
      }
      clearTableSelection();
      onClose();
    });
  }, [editor, tableCellNode, clearTableSelection, onClose]);

  const toggleFirstRowFreeze = useCallback(() => {
    editor.update(() => {
      if (tableCellNode.isAttached()) {
        const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);
        tableNode.setFrozenRows(tableNode.getFrozenRows() === 0 ? 1 : 0);
      }
      clearTableSelection();
      onClose();
    });
  }, [editor, tableCellNode, clearTableSelection, onClose]);

  const toggleFirstColumnFreeze = useCallback(() => {
    editor.update(() => {
      if (tableCellNode.isAttached()) {
        const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);
        tableNode.setFrozenColumns(tableNode.getFrozenColumns() === 0 ? 1 : 0);
      }
      clearTableSelection();
      onClose();
    });
  }, [editor, tableCellNode, clearTableSelection, onClose]);

  const handleCellBackgroundColor = useCallback(
    (value: string | null) => {
      editor.update(() => {
        const selection = $getSelection();
        if ($isRangeSelection(selection) || $isTableSelection(selection)) {
          const fromAnchor = $getTableCellNodeFromLexicalNode(selection.anchor.getNode());
          if ($isTableCellNode(fromAnchor)) {
            fromAnchor.setBackgroundColor(value);
          } else if (tableCellNode.isAttached()) {
            tableCellNode.getLatest().setBackgroundColor(value);
          }

          if ($isTableSelection(selection)) {
            const nodes = selection.getNodes();

            for (const node of nodes) {
              if ($isTableCellNode(node)) {
                node.setBackgroundColor(value);
              }
            }
          }
        } else if (tableCellNode.isAttached()) {
          tableCellNode.getLatest().setBackgroundColor(value);
        }
      });
    },
    [editor, tableCellNode],
  );

  const formatVerticalAlign = (value: string) => {
    editor.update(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection) || $isTableSelection(selection)) {
        const fromAnchor = $getTableCellNodeFromLexicalNode(selection.anchor.getNode());
        if ($isTableCellNode(fromAnchor)) {
          fromAnchor.setVerticalAlign(value);
        } else if (tableCellNode.isAttached()) {
          tableCellNode.getLatest().setVerticalAlign(value);
        }

        if ($isTableSelection(selection)) {
          const nodes = selection.getNodes();

          for (const node of nodes) {
            if ($isTableCellNode(node)) {
              node.setVerticalAlign(value);
            }
          }
        }
      } else if (tableCellNode.isAttached()) {
        tableCellNode.getLatest().setVerticalAlign(value);
      }
    });
    setVerticalSubOpen(false);
  };

  let mergeCellButton: null | JSX.Element = null;
  if (cellMerge) {
    if (canMergeCells) {
      mergeCellButton = (
        <button type="button" className="lexical-table-action-item" onClick={() => mergeTableCellsAtSelection()} data-testid="table-merge-cells">
          셀 병합
        </button>
      );
    } else if (canUnmergeCell) {
      mergeCellButton = (
        <button type="button" className="lexical-table-action-item" onClick={() => unmergeTableCellsAtSelection()} data-testid="table-unmerge-cells">
          병합 해제
        </button>
      );
    }
  }

  const headerStyles = safeCellHeaderStyles(tableCellNode);
  const rowHeaderLabel =
    (headerStyles & TableCellHeaderStates.ROW) === TableCellHeaderStates.ROW ? '행 머리글 제거' : '행 머리글 추가';

  const colHeaderLabel =
    (headerStyles & TableCellHeaderStates.COLUMN) === TableCellHeaderStates.COLUMN
      ? '열 머리글 제거'
      : '열 머리글 추가';

  return (
    <>
      {createPortal(
        <nav
          className="lexical-table-action-dropdown"
          data-testid="lexical-table-cell-action-menu"
          ref={dropDownRef}
          aria-label="테이블 셀 작업"
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
        >
          {mergeCellButton}
          <button
            type="button"
            className="lexical-table-action-item"
            onClick={() => setColorPickerOpen(true)}
            data-testid="table-background-color"
          >
            배경색
          </button>
          <button type="button" className="lexical-table-action-item" onClick={() => toggleRowStriping()} data-testid="table-row-striping">
            줄무늬 행 전환
          </button>
          <div className="relative">
            <button
              type="button"
              className="lexical-table-action-item flex w-full justify-between gap-1"
              onClick={() => setVerticalSubOpen((v) => !v)}
            >
              <span>세로 맞춤</span>
              <span className="text-xs text-muted-foreground">▸</span>
            </button>
            {verticalSubOpen ? (
              <div className="lexical-table-action-sub mt-1 border-t border-border pt-1">
                <button type="button" className="lexical-table-action-item pl-4" onClick={() => formatVerticalAlign('top')}>
                  위쪽
                </button>
                <button type="button" className="lexical-table-action-item pl-4" onClick={() => formatVerticalAlign('middle')}>
                  가운데
                </button>
                <button type="button" className="lexical-table-action-item pl-4" onClick={() => formatVerticalAlign('bottom')}>
                  아래쪽
                </button>
              </div>
            ) : null}
          </div>
          <button type="button" className="lexical-table-action-item" onClick={() => toggleFirstRowFreeze()} data-testid="table-freeze-first-row">
            첫 행 고정 전환
          </button>
          <button type="button" className="lexical-table-action-item" onClick={() => toggleFirstColumnFreeze()} data-testid="table-freeze-first-column">
            첫 열 고정 전환
          </button>
          <hr className="my-1 border-border" />
          <button type="button" className="lexical-table-action-item" onClick={() => insertTableRowAtSelection(false)} data-testid="table-insert-row-above">
            위에 행 {selectionCounts.rows === 1 ? '1개' : `${selectionCounts.rows}개`} 삽입
          </button>
          <button type="button" className="lexical-table-action-item" onClick={() => insertTableRowAtSelection(true)} data-testid="table-insert-row-below">
            아래에 행 {selectionCounts.rows === 1 ? '1개' : `${selectionCounts.rows}개`} 삽입
          </button>
          <hr className="my-1 border-border" />
          <button type="button" className="lexical-table-action-item" onClick={() => insertTableColumnAtSelection(false)} data-testid="table-insert-column-before">
            왼쪽에 열 {selectionCounts.columns === 1 ? '1개' : `${selectionCounts.columns}개`} 삽입
          </button>
          <button type="button" className="lexical-table-action-item" onClick={() => insertTableColumnAtSelection(true)} data-testid="table-insert-column-after">
            오른쪽에 열 {selectionCounts.columns === 1 ? '1개' : `${selectionCounts.columns}개`} 삽입
          </button>
          <hr className="my-1 border-border" />
          <button type="button" className="lexical-table-action-item" onClick={() => deleteTableColumnAtSelection()} data-testid="table-delete-columns">
            열 삭제
          </button>
          <button type="button" className="lexical-table-action-item" onClick={() => deleteTableRowAtSelection()} data-testid="table-delete-rows">
            행 삭제
          </button>
          <button type="button" className="lexical-table-action-item text-destructive" onClick={() => deleteTableAtSelection()} data-testid="table-delete">
            테이블 삭제
          </button>
          <hr className="my-1 border-border" />
          <button type="button" className="lexical-table-action-item" onClick={() => toggleTableRowIsHeader()} data-testid="table-row-header">
            {rowHeaderLabel}
          </button>
          <button type="button" className="lexical-table-action-item" onClick={() => toggleTableColumnIsHeader()} data-testid="table-column-header">
            {colHeaderLabel}
          </button>
        </nav>,
        document.body,
      )}
      {colorPickerOpen
        ? createPortal(
            <div className="fixed inset-0 z-[500] flex items-center justify-center p-4">
              <button
                type="button"
                className="absolute inset-0 h-full w-full cursor-default border-0 bg-black/40 p-0"
                aria-label="배경색 선택 닫기"
                onClick={() => setColorPickerOpen(false)}
              />
              <dialog
                open
                className="relative z-10 max-w-[min(100vw-2rem,24rem)] rounded-lg border border-border bg-card p-4 shadow-xl backdrop:bg-transparent"
                aria-label="셀 배경색"
              >
                <p className="mb-2 text-sm font-medium">셀 배경색</p>
                <HexColorPicker
                  color={normalizeHex(backgroundColor || '#ffffff')}
                  onChange={(c) => {
                    setBackgroundColor(c);
                    handleCellBackgroundColor(c);
                  }}
                />
                <div className="mt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    className="rounded-md border border-border px-3 py-1.5 text-sm"
                    onClick={() => {
                      setBackgroundColor('');
                      handleCellBackgroundColor(null);
                    }}
                  >
                    초기화
                  </button>
                  <button
                    type="button"
                    className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground"
                    onClick={() => setColorPickerOpen(false)}
                  >
                    닫기
                  </button>
                </div>
              </dialog>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

type TableActionMenuLayoutResult =
  | { status: 'ok'; tableObserver: TableObserver; tableCellParentNodeDOM: HTMLElement }
  | { status: 'disable' };

function tryLayoutFromRangeSelection(
  editor: LexicalEditor,
  selection: RangeSelection,
  checkTableCellOverflow: (el: HTMLElement) => boolean,
  setMenuTargetCell: (node: TableCellNode) => void,
): TableActionMenuLayoutResult {
  try {
    const tableCellNodeFromSelection = $getTableCellNodeFromLexicalNode(selection.anchor.getNode());

    if (tableCellNodeFromSelection == null) {
      return { status: 'disable' };
    }

    const tableCellParentNodeDOM = editor.getElementByKey(tableCellNodeFromSelection.getKey());

    if (tableCellParentNodeDOM == null || !tableCellNodeFromSelection.isAttached()) {
      return { status: 'disable' };
    }

    if (checkTableCellOverflow(tableCellParentNodeDOM)) {
      return { status: 'disable' };
    }

    const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNodeFromSelection);
    const tableElement = tryResolveTableDom(editor, tableNode);

    if (tableElement === null) {
      return { status: 'disable' };
    }

    const tableObserver = getTableObserverFromTableElement(tableElement);
    if (tableObserver === null) {
      return { status: 'disable' };
    }
    setMenuTargetCell(tableCellNodeFromSelection);
    return { status: 'ok', tableObserver, tableCellParentNodeDOM };
  } catch (err) {
    console.error('[LexicalTableActionMenu] tryLayoutFromRangeSelection', err);
    return { status: 'disable' };
  }
}

function tryLayoutFromTableSelection(
  editor: LexicalEditor,
  selection: TableSelection,
  checkTableCellOverflow: (el: HTMLElement) => boolean,
): TableActionMenuLayoutResult {
  try {
    const anchorNode = $getTableCellNodeFromLexicalNode(selection.anchor.getNode());
    if (!$isTableCellNode(anchorNode)) {
      return { status: 'disable' };
    }
    const tableNode = $getTableNodeFromLexicalNodeOrThrow(anchorNode);
    const tableElement = tryResolveTableDom(editor, tableNode);
    if (tableElement === null) {
      return { status: 'disable' };
    }
    const tableObserver = getTableObserverFromTableElement(tableElement);
    if (tableObserver === null) {
      return { status: 'disable' };
    }
    const tableCellParentNodeDOM = editor.getElementByKey(anchorNode.getKey());

    if (tableCellParentNodeDOM === null) {
      return { status: 'disable' };
    }

    if (checkTableCellOverflow(tableCellParentNodeDOM)) {
      return { status: 'disable' };
    }
    return { status: 'ok', tableObserver, tableCellParentNodeDOM };
  } catch (err) {
    console.error('[LexicalTableActionMenu] tryLayoutFromTableSelection', err);
    return { status: 'disable' };
  }
}

function computeTableActionMenuLayout(
  editor: LexicalEditor,
  selection: ReturnType<typeof $getSelection>,
  nativeSelection: Selection | null,
  anchorElem: HTMLElement,
  activeElement: Element | null,
  checkTableCellOverflow: (el: HTMLElement) => boolean,
  setMenuTargetCell: (node: TableCellNode) => void,
): TableActionMenuLayoutResult {
  try {
    if (selection == null) {
      return { status: 'disable' };
    }

    if (
      $isRangeSelection(selection) &&
      nativeSelection !== null &&
      anchorElem.contains(nativeSelection.anchorNode)
    ) {
      return tryLayoutFromRangeSelection(editor, selection, checkTableCellOverflow, setMenuTargetCell);
    }

    if ($isTableSelection(selection)) {
      return tryLayoutFromTableSelection(editor, selection, checkTableCellOverflow);
    }

    if (!activeElement) {
      return { status: 'disable' };
    }

    return { status: 'disable' };
  } catch (err) {
    console.error('[LexicalTableActionMenu] computeTableActionMenuLayout', err);
    return { status: 'disable' };
  }
}

function TableCellActionMenuContainer({
  anchorRef,
  cellMerge,
}: Readonly<{
  anchorRef: RefObject<HTMLElement | null>;
  cellMerge: boolean;
}>): JSX.Element {
  const [editor] = useLexicalComposerContext();

  const menuButtonRef = useRef<HTMLDivElement | null>(null);
  const menuRootRef = useRef<HTMLButtonElement | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const [menuTargetCell, setMenuTargetCell] = useState<TableCellNode | null>(null);

  const checkTableCellOverflow = useCallback((tableCellParentNodeDOM: HTMLElement): boolean => {
    const scrollableContainer = tableCellParentNodeDOM.closest('.lexical-table-scrollable-wrapper');
    if (scrollableContainer) {
      const containerRect = scrollableContainer.getBoundingClientRect();
      const cellRect = tableCellParentNodeDOM.getBoundingClientRect();

      const actionButtonRight = cellRect.right - 5;
      const actionButtonLeft = actionButtonRight - 28;

      if (actionButtonRight > containerRect.right || actionButtonLeft < containerRect.left) {
        return true;
      }
    }
    return false;
  }, []);

  const $moveMenu = useCallback(() => {
    const menu = menuButtonRef.current;

    function disable() {
      if (menu) {
        menu.classList.remove('lexical-table-cell-action-wrap--active');
        menu.classList.add('lexical-table-cell-action-wrap--inactive');
      }
      setMenuTargetCell(null);
    }

    try {
      const selection = $getSelection();
      const nativeSelection = getDOMSelection(editor._window);
      const activeElement = document.activeElement;
      const anchorElem = anchorRef.current;

      if (menu == null || anchorElem == null) {
        return disable();
      }

      const layout = computeTableActionMenuLayout(
        editor,
        selection,
        nativeSelection,
        anchorElem,
        activeElement,
        checkTableCellOverflow,
        setMenuTargetCell,
      );

      if (layout.status === 'disable') {
        return disable();
      }

      const { tableObserver, tableCellParentNodeDOM } = layout;
      const enabled = !tableObserver.isSelecting;
      menu.classList.toggle('lexical-table-cell-action-wrap--active', enabled);
      menu.classList.toggle('lexical-table-cell-action-wrap--inactive', !enabled);
      if (enabled) {
        const tableCellRect = tableCellParentNodeDOM.getBoundingClientRect();
        const anchorRect = anchorElem.getBoundingClientRect();
        const top = tableCellRect.top - anchorRect.top;
        const left = tableCellRect.right - anchorRect.left;
        menu.style.transform = `translate(${left}px, ${top}px)`;
      }
    } catch (err) {
      console.error('[LexicalTableActionMenuPlugin] $moveMenu', err);
      disable();
    }
  }, [editor, anchorRef, checkTableCellOverflow]);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const callback = () => {
      timeoutId = undefined;
      editor.getEditorState().read($moveMenu);
    };
    const delayedCallback = () => {
      timeoutId ??= setTimeout(callback, 0);
      return false;
    };
    return mergeRegister(
      editor.registerUpdateListener(delayedCallback),
      editor.registerCommand(SELECTION_CHANGE_COMMAND, delayedCallback, COMMAND_PRIORITY_CRITICAL),
      editor.registerRootListener((rootElement) => {
        if (rootElement) {
          rootElement.addEventListener('pointerup', delayedCallback);
          delayedCallback();
          return () => rootElement.removeEventListener('pointerup', delayedCallback);
        }
      }),
      () => {
        if (timeoutId !== undefined) {
          clearTimeout(timeoutId);
        }
      },
    );
  }, [editor, $moveMenu]);

  const prevTableCellDOM = useRef<TableCellNode | null>(null);

  useEffect(() => {
    if (prevTableCellDOM.current !== menuTargetCell) {
      setIsMenuOpen(false);
    }

    prevTableCellDOM.current = menuTargetCell;
  }, [menuTargetCell]);

  return (
    <div
      className="lexical-table-cell-action-wrap lexical-table-cell-action-wrap--inactive absolute left-0 top-0 z-[4] h-0 w-0"
      ref={menuButtonRef}
    >
      {menuTargetCell === null ? null : (
        <>
          <button
            type="button"
            className="lexical-table-cell-action-btn pointer-events-auto"
            onClick={(e) => {
              e.stopPropagation();
              setIsMenuOpen(!isMenuOpen);
            }}
            ref={menuRootRef}
            data-testid="lexical-table-cell-menu-trigger"
            title="테이블 셀 메뉴"
            aria-label="테이블 셀 메뉴"
            aria-expanded={isMenuOpen}
            aria-haspopup="menu"
          >
            <ChevronDown className="h-3.5 w-3.5" aria-hidden />
          </button>
          {isMenuOpen ? (
            <LexicalTableActionMenuErrorBoundary key={menuTargetCell.getKey()}>
              <TableActionMenu
                contextRef={menuRootRef}
                setIsMenuOpen={setIsMenuOpen}
                onClose={() => setIsMenuOpen(false)}
                tableCellNode={menuTargetCell}
                cellMerge={cellMerge}
              />
            </LexicalTableActionMenuErrorBoundary>
          ) : null}
        </>
      )}
    </div>
  );
}

export function LexicalTableActionMenuPlugin({
  anchorRef,
  cellMerge = true,
}: Readonly<{
  anchorRef: RefObject<HTMLElement | null>;
  cellMerge?: boolean;
}>): JSX.Element | null {
  const isEditable = useLexicalEditable();
  if (!isEditable) {
    return null;
  }
  return <TableCellActionMenuContainer anchorRef={anchorRef} cellMerge={cellMerge} />;
}
