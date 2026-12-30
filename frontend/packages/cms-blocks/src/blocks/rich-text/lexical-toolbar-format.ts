'use client';

import { type LexicalEditor, type LexicalNode, type TextNode } from 'lexical';
import { $createParagraphNode, $getRoot, $getSelection, $isRangeSelection, $isTextNode } from 'lexical';

import { BlockType, DEFAULT_STATE } from './lexical-toolbar-options';

import { $createCodeNode } from '@lexical/code';
import { $insertList, $removeList } from '@lexical/list';
import { $isDecoratorBlockNode } from '@lexical/react/LexicalDecoratorBlockNode';
import { $createHeadingNode, $createQuoteNode, $isHeadingNode, $isQuoteNode } from '@lexical/rich-text';
import { $setBlocksType } from '@lexical/selection';
import { $isTableSelection } from '@lexical/table';
import { $getNearestBlockElementAncestorOrThrow } from '@lexical/utils';

export function clamp(num: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, num));
}

export function parsePx(value: string): number {
  const raw = value.trim().replace('px', '');
  const parsed = Number.parseInt(raw, 10);
  return Number.isNaN(parsed) ? DEFAULT_STATE.fontSizePx : clamp(parsed, 10, 72);
}

export function normalizeHexForPicker(raw: string, fallback: string): string {
  const c = raw.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(c)) return c;
  if (/^#[0-9A-Fa-f]{3}$/.test(c)) {
    const x = c.slice(1);
    return `#${x[0]}${x[0]}${x[1]}${x[1]}${x[2]}${x[2]}`;
  }
  return fallback;
}

export function selectionIsInListType(current: BlockType): boolean {
  return current === 'bullet' || current === 'number' || current === 'check';
}

/**
 * 블록 형식 드롭다운을 누르면 포커스가 툴바로 이동해 Lexical selection이 비는 경우가 있어
 * `$insertList`가 즉시 return된다. Range가 없으면 문서 끝(또는 빈 문서면 빈 단락)으로 복구한다.
 */

/**
 * 블록 형식 드롭다운을 누르면 포커스가 툴바로 이동해 Lexical selection이 비는 경우가 있어
 * `$insertList`가 즉시 return된다. Range가 없으면 문서 끝(또는 빈 문서면 빈 단락)으로 복구한다.
 */
export function ensureRangeSelectionForBlockFormat(): void {
  const selection = $getSelection();
  if ($isRangeSelection(selection)) {
    return;
  }
  const root = $getRoot();
  if (root.getChildrenSize() === 0) {
    const p = $createParagraphNode();
    root.append(p);
    p.select(0, 0);
    return;
  }
  root.selectEnd();
}

export function formatParagraph(editor: LexicalEditor, current: BlockType): void {
  editor.update(() => {
    ensureRangeSelectionForBlockFormat();
    const selection = $getSelection();
    if (!$isRangeSelection(selection)) {
      return;
    }
    if (selectionIsInListType(current)) {
      $removeList();
    }
    const sel = $getSelection();
    if ($isRangeSelection(sel)) {
      $setBlocksType(sel, () => $createParagraphNode());
    }
  });
}

export function formatHeading(editor: LexicalEditor, current: BlockType, headingSize: 'h1' | 'h2' | 'h3'): void {
  if (current === headingSize) {
    return;
  }
  editor.update(() => {
    ensureRangeSelectionForBlockFormat();
    const selection = $getSelection();
    if (!$isRangeSelection(selection)) {
      return;
    }
    if (selectionIsInListType(current)) {
      $removeList();
    }
    const sel = $getSelection();
    if ($isRangeSelection(sel)) {
      $setBlocksType(sel, () => $createHeadingNode(headingSize));
    }
  });
}

/**
 * 목록 삽입은 `dispatchCommand`만 쓰면 포커스/selection 타이밍에 따라 no-op이 될 수 있어,
 * Playground와 동일하게 `editor.update` 안에서 `$insertList`를 호출한다.
 * 다른 목록 타입에서 전환할 때는 먼저 `$removeList`로 정리한다.
 */

/**
 * 목록 삽입은 `dispatchCommand`만 쓰면 포커스/selection 타이밍에 따라 no-op이 될 수 있어,
 * Playground와 동일하게 `editor.update` 안에서 `$insertList`를 호출한다.
 * 다른 목록 타입에서 전환할 때는 먼저 `$removeList`로 정리한다.
 */
export function formatBulletList(editor: LexicalEditor, current: BlockType): void {
  editor.update(() => {
    ensureRangeSelectionForBlockFormat();
    const selection = $getSelection();
    if (!$isRangeSelection(selection)) {
      return;
    }
    if (current === 'bullet') {
      $removeList();
      const sel = $getSelection();
      if ($isRangeSelection(sel)) {
        $setBlocksType(sel, () => $createParagraphNode());
      }
      return;
    }
    if (selectionIsInListType(current)) {
      $removeList();
    }
    $insertList('bullet');
  });
}

export function formatNumberedList(editor: LexicalEditor, current: BlockType): void {
  editor.update(() => {
    ensureRangeSelectionForBlockFormat();
    const selection = $getSelection();
    if (!$isRangeSelection(selection)) {
      return;
    }
    if (current === 'number') {
      $removeList();
      const sel = $getSelection();
      if ($isRangeSelection(sel)) {
        $setBlocksType(sel, () => $createParagraphNode());
      }
      return;
    }
    if (selectionIsInListType(current)) {
      $removeList();
    }
    $insertList('number');
  });
}

export function formatCheckList(editor: LexicalEditor, current: BlockType): void {
  editor.update(() => {
    ensureRangeSelectionForBlockFormat();
    const selection = $getSelection();
    if (!$isRangeSelection(selection)) {
      return;
    }
    if (current === 'check') {
      $removeList();
      const sel = $getSelection();
      if ($isRangeSelection(sel)) {
        $setBlocksType(sel, () => $createParagraphNode());
      }
      return;
    }
    if (selectionIsInListType(current)) {
      $removeList();
    }
    $insertList('check');
  });
}

export function formatQuote(editor: LexicalEditor, current: BlockType): void {
  if (current === 'quote') {
    return;
  }
  editor.update(() => {
    ensureRangeSelectionForBlockFormat();
    const selection = $getSelection();
    if (!$isRangeSelection(selection)) {
      return;
    }
    if (selectionIsInListType(current)) {
      $removeList();
    }
    const sel = $getSelection();
    if ($isRangeSelection(sel)) {
      $setBlocksType(sel, () => $createQuoteNode());
    }
  });
}

export function formatCodeBlock(editor: LexicalEditor, current: BlockType): void {
  if (current === 'code') {
    return;
  }
  editor.update(() => {
    ensureRangeSelectionForBlockFormat();
    let selection = $getSelection();
    if (!selection) {
      return;
    }
    if ($isRangeSelection(selection) && selectionIsInListType(current)) {
      $removeList();
      selection = $getSelection();
    }
    if (!$isRangeSelection(selection)) {
      return;
    }
    if (selection.isCollapsed()) {
      $setBlocksType(selection, () => $createCodeNode());
    } else {
      const textContent = selection.getTextContent();
      const codeNode = $createCodeNode();
      selection.insertNodes([codeNode]);
      const selAfter = $getSelection();
      if ($isRangeSelection(selAfter)) {
        selAfter.insertRawText(textContent);
      }
    }
  });
}

export function resolveTextNodeForClear(
  node: TextNode,
  idx: number,
  nodesLength: number,
  anchorOffset: number,
  focusOffset: number,
  extractedNodes: LexicalNode[],
): TextNode {
  let textNode = node;
  if (idx === 0 && anchorOffset !== 0) {
    textNode = textNode.splitText(anchorOffset)[1] ?? textNode;
  }
  if (idx === nodesLength - 1) {
    textNode = textNode.splitText(focusOffset)[0] ?? textNode;
  }
  const extractedTextNode = extractedNodes[0];
  if (nodesLength === 1 && $isTextNode(extractedTextNode)) {
    return extractedTextNode;
  }
  return textNode;
}

export function stripInlineFormatsFromTextNode(textNode: TextNode): void {
  if (textNode.__style !== '') {
    textNode.setStyle('');
  }
  if (textNode.__format !== 0) {
    textNode.setFormat(0);
  }
  const nearestBlockElement = $getNearestBlockElementAncestorOrThrow(textNode);
  if (nearestBlockElement.__format !== 0) {
    nearestBlockElement.setFormat('');
  }
  if (nearestBlockElement.__indent !== 0) {
    nearestBlockElement.setIndent(0);
  }
}

export function clearFormatting(editor: LexicalEditor): void {
  editor.update(() => {
    const selection = $getSelection();
    if (!$isRangeSelection(selection) && !$isTableSelection(selection)) {
      return;
    }
    const anchor = selection.anchor;
    const focus = selection.focus;
    const nodes = selection.getNodes();
    const extractedNodes = selection.extract();
    if (anchor.key === focus.key && anchor.offset === focus.offset) {
      return;
    }
    nodes.forEach((node, idx) => {
      if ($isTextNode(node)) {
        const textNode = resolveTextNodeForClear(node, idx, nodes.length, anchor.offset, focus.offset, extractedNodes);
        stripInlineFormatsFromTextNode(textNode);
        return;
      }
      if ($isHeadingNode(node) || $isQuoteNode(node)) {
        node.replace($createParagraphNode(), true);
        return;
      }
      if ($isDecoratorBlockNode(node)) {
        node.setFormat('');
      }
    });
  });
}

export function applyBlockType(editor: LexicalEditor, next: BlockType, current: BlockType): void {
  const run = () => {
    switch (next) {
      case 'paragraph':
        formatParagraph(editor, current);
        break;
      case 'h1':
        formatHeading(editor, current, 'h1');
        break;
      case 'h2':
        formatHeading(editor, current, 'h2');
        break;
      case 'h3':
        formatHeading(editor, current, 'h3');
        break;
      case 'bullet':
        formatBulletList(editor, current);
        break;
      case 'number':
        formatNumberedList(editor, current);
        break;
      case 'check':
        formatCheckList(editor, current);
        break;
      case 'quote':
        formatQuote(editor, current);
        break;
      case 'code':
        formatCodeBlock(editor, current);
        break;
      default:
        break;
    }
  };
  /**
   * 드롭다운 클릭 후 포커스/selection 복구 타이밍:
   * 포커스가 툴바로 이동해 selection이 비는 경우가 있어, 모든 블록 타입 변경을 다음 프레임으로 미룬다.
   */
  // 1) 먼저 selection을 강제로 복구(이 단계가 빠지면 헤딩/인용이 no-op이 되기 쉬움)
  editor.focus();
  editor.update(() => {
    ensureRangeSelectionForBlockFormat();
  });
  // 2) 그 다음 프레임에 실제 블록 타입 변경을 실행
  queueMicrotask(() => {
    requestAnimationFrame(() => {
      editor.focus();
      run();
    });
  });
}
