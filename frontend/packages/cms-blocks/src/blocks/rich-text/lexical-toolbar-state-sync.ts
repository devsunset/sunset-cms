'use client';

import { type ElementFormatType, type LexicalEditor, type LexicalNode, type RangeSelection } from 'lexical';
import { $getSelection, $isElementNode, $isRangeSelection, $isRootOrShadowRoot } from 'lexical';

import { parsePx } from './lexical-toolbar-format';
import { BlockType, DEFAULT_STATE, ToolbarState } from './lexical-toolbar-options';

import { $isCodeNode } from '@lexical/code';
import { $isLinkNode } from '@lexical/link';
import { ListNode } from '@lexical/list';
import { $isListItemNode, $isListNode } from '@lexical/list';
import { $isHeadingNode, $isQuoteNode } from '@lexical/rich-text';
import { $getSelectionStyleValueForProperty } from '@lexical/selection';
import { type TableSelection } from '@lexical/table';
import { $isTableSelection } from '@lexical/table';
import { $findMatchingParent, $getNearestNodeOfType } from '@lexical/utils';

export function resolveBlockTypeFromTop(top: LexicalNode | null): BlockType {
  if (top === null) {
    return 'paragraph';
  }
  if ($isListItemNode(top)) {
    const parent = top.getParent();
    if ($isListNode(parent)) {
      return parent.getListType();
    }
  }
  if ($isListNode(top)) {
    return top.getListType();
  }
  if ($isHeadingNode(top)) {
    const tag = top.getTag();
    return tag === 'h1' || tag === 'h2' || tag === 'h3' ? tag : 'paragraph';
  }
  if ($isQuoteNode(top)) {
    return 'quote';
  }
  if ($isCodeNode(top)) {
    return 'code';
  }
  return 'paragraph';
}

export function getSelectedNode(selection: RangeSelection): LexicalNode {
  const anchor = selection.anchor;
  const focus = selection.focus;
  if (anchor.key === focus.key) {
    return anchor.getNode();
  }
  return selection.isBackward() ? focus.getNode() : anchor.getNode();
}

function $findTopLevelElement(node: LexicalNode): LexicalNode {
  const topLevelElement =
    node.getKey() === 'root'
      ? node
      : $findMatchingParent(node, (e) => {
          const parent = e.getParent();
          return parent !== null && $isRootOrShadowRoot(parent);
        });

  if (topLevelElement === null) {
    return node.getTopLevelElementOrThrow();
  }
  return topLevelElement;
}

export function resolveToolbarBlockType(anchorNode: LexicalNode, element: LexicalNode): BlockType {
  if ($isListNode(element)) {
    const parentList = $getNearestNodeOfType(anchorNode, ListNode);
    if (parentList !== null) {
      return parentList.getListType() as BlockType;
    }
    return element.getListType() as BlockType;
  }
  return resolveBlockTypeFromTop(element);
}

/** 메뉴 클릭 시점의 실제 캐럿 기준 블록 타입 (React state와 불일치할 때 목록 전환/토글이 깨지는 것을 방지). */

/** 메뉴 클릭 시점의 실제 캐럿 기준 블록 타입 (React state와 불일치할 때 목록 전환/토글이 깨지는 것을 방지). */

/** 메뉴 클릭 시점의 실제 캐럿 기준 블록 타입 (React state와 불일치할 때 목록 전환/토글이 깨지는 것을 방지). */
export function readToolbarBlockTypeFromEditor(editor: LexicalEditor): BlockType {
  let blockType: BlockType = DEFAULT_STATE.blockType;
  editor.getEditorState().read(() => {
    const selection = $getSelection();
    if ($isRangeSelection(selection)) {
      const anchorNode = selection.anchor.getNode();
      const element = $findTopLevelElement(anchorNode);
      blockType = resolveToolbarBlockType(anchorNode, element);
      return;
    }
    if ($isTableSelection(selection)) {
      const anchorNode = selection.anchor.getNode();
      const element = $findTopLevelElement(anchorNode);
      blockType = resolveToolbarBlockType(anchorNode, element);
    }
  });
  return blockType;
}

export function resolveToolbarAlignForRange(selection: RangeSelection, element: LexicalNode): ElementFormatType {
  const node = getSelectedNode(selection);
  const parent = node.getParent();
  if (parent !== null && $isLinkNode(parent)) {
    const matchingParent = $findMatchingParent(node, (parentNode) => $isElementNode(parentNode) && !parentNode.isInline());
    if ($isElementNode(matchingParent)) {
      return matchingParent.getFormatType();
    }
    return 'left';
  }
  if ($isElementNode(element)) {
    return element.getFormatType();
  }
  return 'left';
}

export function mergeSelectionStyleIntoToolbar(
  mergeToolbar: (partial: Partial<ToolbarState>) => void,
  sel: RangeSelection | TableSelection,
  partial: Partial<ToolbarState>,
): void {
  mergeToolbar({
    bold: sel.hasFormat('bold'),
    italic: sel.hasFormat('italic'),
    underline: sel.hasFormat('underline'),
    strike: sel.hasFormat('strikethrough'),
    code: sel.hasFormat('code'),
    subscript: sel.hasFormat('subscript'),
    superscript: sel.hasFormat('superscript'),
    highlight: sel.hasFormat('highlight'),
    fontFamily: $getSelectionStyleValueForProperty(sel, 'font-family', DEFAULT_STATE.fontFamily),
    fontSizePx: parsePx($getSelectionStyleValueForProperty(sel, 'font-size', `${DEFAULT_STATE.fontSizePx}px`)),
    color: $getSelectionStyleValueForProperty(sel, 'color', DEFAULT_STATE.color),
    bgColor: $getSelectionStyleValueForProperty(sel, 'background-color', DEFAULT_STATE.bgColor),
    ...partial,
  });
}

export function resolveLinkUrlFromRangeSelection(selection: RangeSelection): string {
  const node = getSelectedNode(selection);
  const parent = node.getParent();
  if (parent !== null && $isLinkNode(parent)) {
    return parent.getURL();
  }
  if ($isLinkNode(node)) {
    return node.getURL();
  }
  return 'https://';
}

export function syncLexicalPlaygroundToolbarFromEditor(
  editor: LexicalEditor,
  mergeToolbar: (partial: Partial<ToolbarState>) => void,
  setLinkUrl: (url: string) => void,
  linkUrlInputFocusedRef: { current: boolean },
): void {
  editor.getEditorState().read(() => {
    const selection = $getSelection();

    if ($isRangeSelection(selection)) {
      const anchorNode = selection.anchor.getNode();
      const element = $findTopLevelElement(anchorNode);
      const blockType = resolveToolbarBlockType(anchorNode, element);
      const align = resolveToolbarAlignForRange(selection, element);
      mergeSelectionStyleIntoToolbar(mergeToolbar, selection, { blockType, align });
      if (!linkUrlInputFocusedRef.current) {
        setLinkUrl(resolveLinkUrlFromRangeSelection(selection));
      }
      return;
    }

    if ($isTableSelection(selection)) {
      const anchorNode = selection.anchor.getNode();
      const element = $findTopLevelElement(anchorNode);
      const blockType = resolveToolbarBlockType(anchorNode, element);
      const align: ElementFormatType = $isElementNode(element) ? element.getFormatType() : 'left';
      mergeSelectionStyleIntoToolbar(mergeToolbar, selection, { blockType, align });
      if (!linkUrlInputFocusedRef.current) {
        setLinkUrl('https://');
      }
    }
  });
}
