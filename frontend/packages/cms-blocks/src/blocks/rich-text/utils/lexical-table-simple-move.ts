/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * Lexical 0.33 @lexical/table에 없는 $isSimpleTable / $moveTableColumn — 상위 버전과 동일 동작을 위해 이식.
 */

import { $isTableCellNode, $isTableRowNode, type TableNode } from '@lexical/table';

/**
 * 병합 셀이 없는 단순 테이블인지 확인합니다.
 */
export function $isSimpleTable(table: TableNode): boolean {
  const rows = table.getChildren();
  let columns: null | number = null;
  for (const row of rows) {
    if (!$isTableRowNode(row)) {
      return false;
    }
    columns ??= row.getChildrenSize();
    if (row.getChildrenSize() !== columns) {
      return false;
    }
    const cells = row.getChildren();
    for (const cell of cells) {
      if (
        !$isTableCellNode(cell) ||
        cell.getRowSpan() !== 1 ||
        cell.getColSpan() !== 1
      ) {
        return false;
      }
    }
  }
  return (columns || 0) > 0;
}

/**
 * 단순 테이블에서 열 위치를 옮깁니다.
 */
export function $moveTableColumn(
  tableNode: TableNode,
  originColumn: number,
  targetColumn: number,
): void {
  if (originColumn === targetColumn) {
    return;
  }
  const columnCount = tableNode.getColumnCount();
  if (
    originColumn < 0 ||
    originColumn >= columnCount ||
    targetColumn < 0 ||
    targetColumn >= columnCount
  ) {
    return;
  }
  if (!$isSimpleTable(tableNode)) {
    return;
  }
  const rows = tableNode.getChildren().filter($isTableRowNode);
  rows.forEach((row) => {
    const cells = row.getChildren();
    const [moved] = cells.splice(originColumn, 1);
    if (moved === undefined) {
      return;
    }
    cells.splice(targetColumn, 0, moved);
    row.splice(0, cells.length, cells);
  });
  const colWidths = tableNode.getColWidths();
  if (colWidths?.length === columnCount) {
    const newWidths = [...colWidths];
    const [movedWidth] = newWidths.splice(originColumn, 1);
    if (movedWidth !== undefined) {
      newWidths.splice(targetColumn, 0, movedWidth);
      tableNode.setColWidths(newWidths);
    }
  }
}
