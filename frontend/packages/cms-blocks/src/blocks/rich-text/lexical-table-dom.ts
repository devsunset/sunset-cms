import type { LexicalEditor } from 'lexical';

import { getTableElement, type TableNode } from '@lexical/table';

/**
 * 스크롤 래퍼 + 테이블 DOM 타이밍 이슈 시 Lexical dev의 `getTableElement` / `TableNode.getDOMSlot`이
 * `formatDevErrorMessage`로 예외를 던져 React 전역이 죽을 수 있음 — 읽기 경로에서는 null로 폴백.
 */
export function tryResolveTableDom(editor: LexicalEditor, tableNode: TableNode): HTMLTableElement | null {
  const dom = editor.getElementByKey(tableNode.getKey());
  if (dom == null) {
    return null;
  }
  try {
    return getTableElement(tableNode, dom);
  } catch {
    return null;
  }
}
