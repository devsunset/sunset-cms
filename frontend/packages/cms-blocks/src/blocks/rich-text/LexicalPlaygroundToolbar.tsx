'use client';

import { type Dispatch, type RefObject, type SetStateAction, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { HexColorPicker } from 'react-colorful';
import { createPortal } from 'react-dom';
import {
  $createParagraphNode,
  $getRoot,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  $isRootOrShadowRoot,
  $isTextNode,
  CAN_REDO_COMMAND,
  CAN_UNDO_COMMAND,
  COMMAND_PRIORITY_LOW,
  type ElementFormatType,
  FORMAT_ELEMENT_COMMAND,
  FORMAT_TEXT_COMMAND,
  INDENT_CONTENT_COMMAND,
  type LexicalEditor,
  type LexicalNode,
  OUTDENT_CONTENT_COMMAND,
  type RangeSelection,
  REDO_COMMAND,
  SELECTION_CHANGE_COMMAND,
  type TextNode,
  UNDO_COMMAND,
} from 'lexical';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronDown,
  Code,
  FileText,
  IndentIncrease,
  Italic,
  Link2,
  Minus,
  Outdent,
  PaintBucket,
  Plus,
  Quote,
  Redo2,
  Strikethrough,
  Subscript,
  Superscript,
  Table2,
  Type,
  Underline,
  Undo2,
} from 'lucide-react';

import { $createCodeNode, $isCodeNode } from '@lexical/code';
import { $isLinkNode, TOGGLE_LINK_COMMAND } from '@lexical/link';
import {
  $insertList,
  $isListItemNode,
  $isListNode,
  $removeList,
  ListNode,
} from '@lexical/list';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $isDecoratorBlockNode } from '@lexical/react/LexicalDecoratorBlockNode';
import { INSERT_HORIZONTAL_RULE_COMMAND } from '@lexical/react/LexicalHorizontalRuleNode';
import { $createHeadingNode, $createQuoteNode, $isHeadingNode, $isQuoteNode } from '@lexical/rich-text';
import { $getSelectionStyleValueForProperty, $patchStyleText, $setBlocksType } from '@lexical/selection';
import { $isTableSelection, INSERT_TABLE_COMMAND, type TableSelection } from '@lexical/table';
import { $findMatchingParent, $getNearestBlockElementAncestorOrThrow, $getNearestNodeOfType } from '@lexical/utils';

type BlockType = 'paragraph' | 'h1' | 'h2' | 'h3' | 'bullet' | 'number' | 'check' | 'quote' | 'code';

type ToolbarState = Readonly<{
  canUndo: boolean;
  canRedo: boolean;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  code: boolean;
  subscript: boolean;
  superscript: boolean;
  highlight: boolean;
  blockType: BlockType;
  align: ElementFormatType;
  fontFamily: string;
  fontSizePx: number;
  color: string;
  bgColor: string;
}>;

const DEFAULT_STATE: ToolbarState = {
  canUndo: false,
  canRedo: false,
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  code: false,
  subscript: false,
  superscript: false,
  highlight: false,
  blockType: 'paragraph',
  align: 'left',
  fontFamily: 'Arial',
  fontSizePx: 15,
  color: '#111827',
  bgColor: '#ffffff',
};

const FONT_FAMILY_OPTIONS: readonly string[] = [
  'Arial',
  'Courier New',
  'Georgia',
  'Times New Roman',
  'Trebuchet MS',
  'Verdana',
  'system-ui',
];

const BLOCK_OPTIONS: ReadonlyArray<{ value: BlockType; label: string }> = [
  { value: 'paragraph', label: '본문' },
  { value: 'h1', label: '제목 1' },
  { value: 'h2', label: '제목 2' },
  { value: 'h3', label: '제목 3' },
  { value: 'bullet', label: '글머리 목록' },
  { value: 'number', label: '번호 목록' },
  { value: 'check', label: '체크 목록' },
  { value: 'quote', label: '인용구' },
  { value: 'code', label: '코드 블록' },
];

const ALIGN_MENU: ReadonlyArray<{ value: ElementFormatType; label: string; shortcut?: string; Icon: typeof AlignLeft }> = [
  { value: 'left', label: '왼쪽 정렬', shortcut: 'Ctrl+Shift+L', Icon: AlignLeft },
  { value: 'center', label: '가운데 정렬', shortcut: 'Ctrl+Shift+E', Icon: AlignCenter },
  { value: 'right', label: '오른쪽 정렬', shortcut: 'Ctrl+Shift+R', Icon: AlignRight },
  { value: 'justify', label: '양쪽 정렬', shortcut: 'Ctrl+Shift+J', Icon: AlignJustify },
  { value: 'start', label: '시작 정렬', Icon: AlignLeft },
  { value: 'end', label: '끝 정렬', Icon: AlignRight },
];

const PRESET_COLORS: readonly string[] = [
  '#f44336',
  '#ff9800',
  '#ffeb3b',
  '#795548',
  '#8bc34a',
  '#2e7d32',
  '#9c27b0',
  '#e91e63',
  '#2196f3',
  '#00bcd4',
  '#cddc39',
  '#000000',
  '#424242',
  '#9e9e9e',
  '#ffffff',
  '#eeeeee',
];

function clamp(num: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, num));
}

function parsePx(value: string): number {
  const raw = value.trim().replace('px', '');
  const parsed = Number.parseInt(raw, 10);
  return Number.isNaN(parsed) ? DEFAULT_STATE.fontSizePx : clamp(parsed, 10, 72);
}

function normalizeHexForPicker(raw: string, fallback: string): string {
  const c = raw.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(c)) return c;
  if (/^#[0-9A-Fa-f]{3}$/.test(c)) {
    const x = c.slice(1);
    return `#${x[0]}${x[0]}${x[1]}${x[1]}${x[2]}${x[2]}`;
  }
  return fallback;
}

function selectionIsInListType(current: BlockType): boolean {
  return current === 'bullet' || current === 'number' || current === 'check';
}

/**
 * 블록 형식 드롭다운을 누르면 포커스가 툴바로 이동해 Lexical selection이 비는 경우가 있어
 * `$insertList`가 즉시 return된다. Range가 없으면 문서 끝(또는 빈 문서면 빈 단락)으로 복구한다.
 */
function ensureRangeSelectionForBlockFormat(): void {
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

function formatParagraph(editor: LexicalEditor, current: BlockType): void {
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

function formatHeading(editor: LexicalEditor, current: BlockType, headingSize: 'h1' | 'h2' | 'h3'): void {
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
function formatBulletList(editor: LexicalEditor, current: BlockType): void {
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

function formatNumberedList(editor: LexicalEditor, current: BlockType): void {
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

function formatCheckList(editor: LexicalEditor, current: BlockType): void {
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

function formatQuote(editor: LexicalEditor, current: BlockType): void {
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

function formatCodeBlock(editor: LexicalEditor, current: BlockType): void {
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

function resolveTextNodeForClear(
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

function stripInlineFormatsFromTextNode(textNode: TextNode): void {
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

function clearFormatting(editor: LexicalEditor): void {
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

function resolveBlockTypeFromTop(top: LexicalNode | null): BlockType {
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

function getSelectedNode(selection: RangeSelection): LexicalNode {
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

function resolveToolbarBlockType(anchorNode: LexicalNode, element: LexicalNode): BlockType {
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
function readToolbarBlockTypeFromEditor(editor: LexicalEditor): BlockType {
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

function resolveToolbarAlignForRange(selection: RangeSelection, element: LexicalNode): ElementFormatType {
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

function mergeSelectionStyleIntoToolbar(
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

function resolveLinkUrlFromRangeSelection(selection: RangeSelection): string {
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

function syncLexicalPlaygroundToolbarFromEditor(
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

function applyBlockType(editor: LexicalEditor, next: BlockType, current: BlockType): void {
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

function ToolbarDivider() {
  return <span className="mx-1 h-7 w-px shrink-0 bg-slate-200" aria-hidden />;
}

const HORIZONTAL_TEXT_STYLE: Readonly<React.CSSProperties> = {
  writingMode: 'horizontal-tb',
  textOrientation: 'mixed',
};

function useFixedPopoverPosition(
  open: boolean,
  anchorRef: React.RefObject<HTMLElement | null>,
): Readonly<{ top: number; left: number; width: number }> | null {
  const [pos, setPos] = useState<Readonly<{ top: number; left: number; width: number }> | null>(null);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }

    const update = () => {
      const el = anchorRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setPos({ top: r.bottom + 6, left: r.left, width: r.width });
    };

    update();
    const onScroll = () => update();
    globalThis.addEventListener('scroll', onScroll, true);
    globalThis.addEventListener('resize', update);
    return () => {
      globalThis.removeEventListener('scroll', onScroll, true);
      globalThis.removeEventListener('resize', update);
    };
  }, [anchorRef, open]);

  return pos;
}

function PortalPanel({
  open,
  anchorRef,
  portalRoot,
  className,
  children,
  align = 'left',
  panelRef,
}: Readonly<{
  open: boolean;
  anchorRef: React.RefObject<HTMLElement | null>;
  portalRoot: HTMLElement;
  className: string;
  children: React.ReactNode;
  align?: 'left' | 'right';
  panelRef?: React.RefObject<HTMLDivElement | null>;
}>) {
  const pos = useFixedPopoverPosition(open, anchorRef);
  if (!open || !pos) return null;
  const left = align === 'right' ? pos.left + pos.width : pos.left;
  const transform = align === 'right' ? 'translateX(-100%)' : undefined;
  const maxHeight = `calc(100vh - ${pos.top}px - 12px)`;

  return createPortal(
    <div
      ref={panelRef as React.RefObject<HTMLDivElement> | undefined}
      data-lexical-portal-panel
      className={className}
      style={{ ...HORIZONTAL_TEXT_STYLE, top: pos.top, left, transform, maxHeight }}
    >
      {children}
    </div>,
    portalRoot,
  );
}

function PlaygroundColorPopover({
  open,
  value,
  onChange,
  anchorRef,
  portalRoot,
  panelRef,
}: Readonly<{
  open: boolean;
  value: string;
  onChange: (hex: string) => void;
  anchorRef: React.RefObject<HTMLElement | null>;
  portalRoot: HTMLElement;
  panelRef?: React.RefObject<HTMLDivElement | null>;
}>) {
  const [hex, setHex] = useState(() => normalizeHexForPicker(value, '#111827'));
  const pos = useFixedPopoverPosition(open, anchorRef);
  useEffect(() => {
    if (open) {
      setHex(normalizeHexForPicker(value, '#111827'));
    }
  }, [open, value]);

  if (!open || !pos) return null;

  return createPortal(
    <div
      ref={panelRef as React.RefObject<HTMLDivElement> | undefined}
      data-lexical-color-popover
      className="fixed z-[500] w-[17rem] overflow-y-auto rounded-lg border border-slate-200 bg-white p-3 shadow-xl [writing-mode:horizontal-tb]"
      style={{
        ...HORIZONTAL_TEXT_STYLE,
        top: pos.top,
        left: pos.left,
        maxHeight: `calc(100vh - ${pos.top}px - 12px)`,
      }}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500">Hex</span>
        <input
          value={hex}
          onChange={(e) => {
            const v = e.target.value;
            setHex(v);
            if (/^#[0-9A-Fa-f]{6}$/.test(v)) {
              onChange(v);
            }
          }}
          className="w-28 rounded border border-slate-200 px-2 py-1 font-mono text-xs outline-none focus:border-blue-500"
          spellCheck={false}
        />
      </div>
      <div
        className="mb-2 gap-1.5"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(8, 1.5rem)',
          gridAutoRows: '1.5rem',
          width: 'max-content',
        }}
      >
        {PRESET_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            className={`h-6 w-6 rounded border ${c === '#ffffff' ? 'border-slate-300' : 'border-transparent'}`}
            style={{ backgroundColor: c }}
            title={c}
            aria-label={`색상 ${c}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setHex(c);
              onChange(c);
            }}
          />
        ))}
      </div>
      <div className="[&_.react-colorful]:h-32 [&_.react-colorful]:w-full">
        <HexColorPicker
          color={normalizeHexForPicker(hex, '#111827')}
          onChange={(c) => {
            setHex(c);
            onChange(c);
          }}
        />
      </div>
    </div>,
    portalRoot,
  );
}

function TablePicker({
  open,
  anchorRef,
  onClose,
  onPick,
  portalRoot,
}: Readonly<{
  open: boolean;
  anchorRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
  onPick: (rows: number, cols: number) => void;
  portalRoot: HTMLElement;
}>) {
  const [hoverRows, setHoverRows] = useState(3);
  const [hoverCols, setHoverCols] = useState(3);
  const portalRef = useRef<HTMLDivElement | null>(null);
  const anchorElRef = anchorRef as unknown as React.RefObject<HTMLElement | null>;
  const pos = useFixedPopoverPosition(open, anchorElRef);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target == null) return;
      if (anchorRef.current?.contains(target)) return;
      if (portalRef.current?.contains(target)) return;
      onClose();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [anchorRef, onClose, open]);
  if (!open || !pos) return null;

  return createPortal(
    <div
      ref={portalRef}
      className="fixed z-[500] max-h-[min(70vh,28rem)] min-w-[12rem] overflow-y-auto rounded-lg border border-slate-200 bg-white p-2 shadow-md [writing-mode:horizontal-tb]"
      data-testid="lexical-table-picker"
      data-lexical-portal-panel
      style={{ ...HORIZONTAL_TEXT_STYLE, top: pos.top, left: pos.left }}
    >
      <div className="mb-2 text-xs text-slate-600">
        {hoverRows} × {hoverCols}
      </div>
      <div
        className="gap-1"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(6, 1.25rem)',
          gridAutoRows: '1.25rem',
          width: 'max-content',
          writingMode: 'horizontal-tb',
        }}
      >
        {Array.from({ length: 36 }).map((_, index) => {
          const r = Math.floor(index / 6) + 1;
          const c = (index % 6) + 1;
          const active = r <= hoverRows && c <= hoverCols;
          return (
            <button
              key={`${r}-${c}`}
              type="button"
              aria-label={`${r}행 ${c}열 선택`}
              className={
                active
                  ? 'h-5 w-5 rounded border border-blue-500 bg-blue-100'
                  : 'h-5 w-5 rounded border border-slate-300 bg-white hover:bg-slate-100'
              }
              onMouseEnter={() => {
                setHoverRows(r);
                setHoverCols(c);
              }}
              onMouseDown={(event) => {
                event.preventDefault();
                onPick(r, c);
              }}
            />
          );
        })}
      </div>
    </div>,
    portalRoot,
  );
}

type OpenPanel = 'block' | 'font' | 'align' | 'aa' | 'fg' | 'bg' | 'link' | null;

function useLexicalPlaygroundToolbarDismissPanels(
  toolbarRef: RefObject<HTMLDivElement | null>,
  setOpenPanel: Dispatch<SetStateAction<OpenPanel>>,
  setShowTablePicker: Dispatch<SetStateAction<boolean>>,
  portalPanelRefs: ReadonlyArray<React.RefObject<HTMLDivElement | null>>,
): void {
  useEffect(() => {
    const onDocMouseDown = (e: MouseEvent) => {
      const t = e.target as Node | null;
      if (t == null) return;
      if (toolbarRef.current?.contains(t)) return;
      if (portalPanelRefs.some((r) => r.current?.contains(t))) return;
      setOpenPanel(null);
      setShowTablePicker(false);
    };
    document.addEventListener('mousedown', onDocMouseDown, true);
    return () => document.removeEventListener('mousedown', onDocMouseDown, true);
  }, [portalPanelRefs, setOpenPanel, setShowTablePicker, toolbarRef]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenPanel(null);
        setShowTablePicker(false);
      }
    };
    globalThis.addEventListener('keydown', onKeyDown);
    return () => globalThis.removeEventListener('keydown', onKeyDown);
  }, [setOpenPanel, setShowTablePicker]);
}

function useLexicalPlaygroundToolbarLifecycle(
  editor: LexicalEditor,
  mergeToolbar: (partial: Partial<ToolbarState>) => void,
  syncToolbar: () => void,
): void {
  useEffect(() => {
    const cleanSelection = editor.registerCommand(
      SELECTION_CHANGE_COMMAND,
      () => {
        syncToolbar();
        return false;
      },
      COMMAND_PRIORITY_LOW,
    );
    const cleanUpdate = editor.registerUpdateListener(() => {
      syncToolbar();
    });
    const cleanUndo = editor.registerCommand(
      CAN_UNDO_COMMAND,
      (payload) => {
        mergeToolbar({ canUndo: payload });
        return false;
      },
      COMMAND_PRIORITY_LOW,
    );
    const cleanRedo = editor.registerCommand(
      CAN_REDO_COMMAND,
      (payload) => {
        mergeToolbar({ canRedo: payload });
        return false;
      },
      COMMAND_PRIORITY_LOW,
    );
    syncToolbar();
    return () => {
      cleanSelection();
      cleanUpdate();
      cleanUndo();
      cleanRedo();
    };
  }, [editor, mergeToolbar, syncToolbar]);
}

export type LexicalPlaygroundToolbarTogglePayload = Readonly<{
  editor: LexicalEditor;
  nextMode: boolean;
}>;

type LexicalPlaygroundToolbarProps = Readonly<{
  sourceMode?: boolean;
  onToggleSourceMode?: (payload: LexicalPlaygroundToolbarTogglePayload) => void;
}>;

export function LexicalPlaygroundToolbar({
  sourceMode = false,
  onToggleSourceMode,
}: LexicalPlaygroundToolbarProps) {
  const [editor] = useLexicalComposerContext();
  const [state, setState] = useState<ToolbarState>(DEFAULT_STATE);
  const tableAnchorRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [showTablePicker, setShowTablePicker] = useState(false);
  const [openPanel, setOpenPanel] = useState<OpenPanel>(null);
  const [linkUrl, setLinkUrl] = useState('https://');
  const linkUrlInputFocusedRef = useRef(false);
  const fgTriggerRef = useRef<HTMLButtonElement>(null);
  const bgTriggerRef = useRef<HTMLButtonElement>(null);
  const blockTriggerRef = useRef<HTMLButtonElement>(null);
  const fontTriggerRef = useRef<HTMLButtonElement>(null);
  const aaTriggerRef = useRef<HTMLButtonElement>(null);
  const alignTriggerRef = useRef<HTMLButtonElement>(null);
  const linkTriggerRef = useRef<HTMLButtonElement>(null);

  const blockPanelRef = useRef<HTMLDivElement | null>(null);
  const fontPanelRef = useRef<HTMLDivElement | null>(null);
  const aaPanelRef = useRef<HTMLDivElement | null>(null);
  const alignPanelRef = useRef<HTMLDivElement | null>(null);
  const linkPanelRef = useRef<HTMLDivElement | null>(null);
  const fgPanelRef = useRef<HTMLDivElement | null>(null);
  const bgPanelRef = useRef<HTMLDivElement | null>(null);
  const [portalRoot, setPortalRoot] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const el = toolbarRef.current;
    if (!el) return;
    const dialog = el.closest('dialog');
    setPortalRoot((dialog as HTMLElement | null) ?? document.body);
  }, []);

  const mergeToolbar = useCallback((partial: Partial<ToolbarState>) => {
    setState((prev) => ({ ...prev, ...partial }));
  }, []);

  const syncToolbar = useCallback(() => {
    syncLexicalPlaygroundToolbarFromEditor(editor, mergeToolbar, setLinkUrl, linkUrlInputFocusedRef);
  }, [editor, mergeToolbar]);

  useLexicalPlaygroundToolbarLifecycle(editor, mergeToolbar, syncToolbar);

  const applyStyle = useCallback(
    (style: Record<string, string>) => {
      editor.focus();
      editor.update(() => {
        const selection = $getSelection();
        if (!$isRangeSelection(selection)) return;
        $patchStyleText(selection, style);
      });
    },
    [editor],
  );

  const dispatchCommand = useCallback(
    <TPayload,>(command: Parameters<LexicalEditor['dispatchCommand']>[0], payload: TPayload) => {
      editor.focus();
      editor.dispatchCommand(command, payload);
    },
    [editor],
  );

  useLexicalPlaygroundToolbarDismissPanels(toolbarRef, setOpenPanel, setShowTablePicker, [
    blockPanelRef,
    fontPanelRef,
    aaPanelRef,
    alignPanelRef,
    linkPanelRef,
    fgPanelRef,
    bgPanelRef,
  ]);

  const blockLabel = BLOCK_OPTIONS.find((o) => o.value === state.blockType)?.label ?? '본문';
  const alignLabel = ALIGN_MENU.find((o) => o.value === state.align)?.label ?? '왼쪽 정렬';
  const AlignToolbarIcon = ALIGN_MENU.find((a) => a.value === state.align)?.Icon ?? AlignLeft;
  const fgHex = normalizeHexForPicker(state.color, '#111827');
  const bgHex = normalizeHexForPicker(state.bgColor, '#ffffff');

  const fgPopoverValue = useMemo(() => fgHex, [fgHex]);
  const bgPopoverValue = useMemo(() => bgHex, [bgHex]);

  const triggerClass =
    'inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-slate-100 px-2 text-sm text-slate-800 hover:bg-slate-200';
  const iconBtn =
    'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40';
  const iconBtnActive = 'bg-blue-100 text-blue-800';

  const onToggleSource = useCallback(() => {
    onToggleSourceMode?.({ editor, nextMode: !sourceMode });
  }, [editor, onToggleSourceMode, sourceMode]);

  return (
    <div
      className="relative z-20 mb-2 min-w-0 max-w-full border-b border-slate-200 bg-white pb-2 pt-1"
      data-testid="lexical-toolbar"
      style={HORIZONTAL_TEXT_STYLE}
    >
      {/* 좁은 폭(모달·390px)에서는 오른쪽이 잘리지 않도록 줄바꿈한다. 드롭다운은 포털이라 클리핑 없음. */}
      <div className="min-w-0 max-w-full">
        <div
          ref={toolbarRef}
          className="relative flex min-h-10 w-full min-w-0 flex-wrap items-center gap-x-0.5 gap-y-1 overflow-visible [writing-mode:horizontal-tb]"
          style={HORIZONTAL_TEXT_STYLE}
        >
      <button
        type="button"
        title="실행 취소"
        aria-label="실행 취소"
        disabled={!state.canUndo}
        className={iconBtn}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => dispatchCommand(UNDO_COMMAND, undefined)}
      >
        <Undo2 className="h-4 w-4" strokeWidth={1.75} />
      </button>
      <button
        type="button"
        title="다시 실행"
        aria-label="다시 실행"
        disabled={!state.canRedo}
        className={iconBtn}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => dispatchCommand(REDO_COMMAND, undefined)}
      >
        <Redo2 className="h-4 w-4" strokeWidth={1.75} />
      </button>

      <ToolbarDivider />

      <div className="relative">
        <button
          type="button"
          className={triggerClass}
          data-testid="lexical-toolbar-block-type"
          ref={blockTriggerRef}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOpenPanel((p) => (p === 'block' ? null : 'block'))}
        >
          <FileText className="h-4 w-4 text-slate-600" strokeWidth={1.75} />
          <span className="max-w-[9rem] truncate" title={blockLabel}>{blockLabel}</span>
          <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
        </button>
        <PortalPanel
          open={openPanel === 'block'}
          anchorRef={blockTriggerRef as unknown as React.RefObject<HTMLElement | null>}
          portalRoot={portalRoot ?? document.body}
          className="fixed z-[500] min-w-[12rem] rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
          panelRef={blockPanelRef}
        >
          {BLOCK_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              data-testid={`lexical-toolbar-block-option-${o.value}`}
              className="flex w-full items-center px-3 py-2 text-left text-sm text-slate-800 hover:bg-slate-100"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const current = readToolbarBlockTypeFromEditor(editor);
                applyBlockType(editor, o.value, current);
                setOpenPanel(null);
              }}
            >
              {o.label}
            </button>
          ))}
        </PortalPanel>
      </div>

      <ToolbarDivider />

      <div className="relative">
        <button
          type="button"
          data-testid="lexical-toolbar-font-trigger"
          ref={fontTriggerRef}
          className={triggerClass}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOpenPanel((p) => (p === 'font' ? null : 'font'))}
        >
          <Type className="h-4 w-4 text-slate-600" strokeWidth={1.75} />
          <span className="max-w-[7rem] truncate" title={state.fontFamily}>{state.fontFamily}</span>
          <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
        </button>
        <PortalPanel
          open={openPanel === 'font'}
          anchorRef={fontTriggerRef as unknown as React.RefObject<HTMLElement | null>}
          portalRoot={portalRoot ?? document.body}
          className="fixed z-[500] max-h-64 min-w-[10rem] overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
          panelRef={fontPanelRef}
        >
          {FONT_FAMILY_OPTIONS.includes(state.fontFamily) ? null : (
            <button
              type="button"
              className="w-full px-3 py-2 text-left text-sm hover:bg-slate-100"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                applyStyle({ 'font-family': state.fontFamily });
                setOpenPanel(null);
              }}
            >
              {state.fontFamily}
            </button>
          )}
          {FONT_FAMILY_OPTIONS.map((font) => (
            <button
              key={font}
              type="button"
              className="w-full px-3 py-2 text-left text-sm hover:bg-slate-100"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                applyStyle({ 'font-family': font });
                setOpenPanel(null);
              }}
            >
              {font}
            </button>
          ))}
        </PortalPanel>
      </div>

      <ToolbarDivider />

      <div className="inline-flex h-8 shrink-0 items-center overflow-hidden rounded-md border border-slate-200 bg-white">
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center text-slate-600 hover:bg-slate-100"
          title="글자 크기 줄이기"
          aria-label="글자 크기 줄이기"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => applyStyle({ 'font-size': `${clamp(state.fontSizePx - 1, 10, 72)}px` })}
        >
          <Minus className="h-4 w-4" />
        </button>
        <input
          aria-label="글자 크기(px)"
          className="h-8 w-10 border-x border-slate-200 px-1 text-center text-sm text-slate-800 outline-none"
          value={state.fontSizePx}
          onChange={(e) => {
            const next = Number.parseInt(e.target.value, 10);
            if (!Number.isNaN(next)) applyStyle({ 'font-size': `${clamp(next, 10, 72)}px` });
          }}
        />
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center text-slate-600 hover:bg-slate-100"
          title="글자 크기 늘리기"
          aria-label="글자 크기 늘리기"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => applyStyle({ 'font-size': `${clamp(state.fontSizePx + 1, 10, 72)}px` })}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <ToolbarDivider />

      <button
        type="button"
        title="굵게"
        aria-label="굵게"
        className={[iconBtn, state.bold ? iconBtnActive : ''].join(' ')}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => dispatchCommand(FORMAT_TEXT_COMMAND, 'bold')}
      >
        <Bold className="h-4 w-4" strokeWidth={2} />
      </button>
      <button
        type="button"
        title="기울임"
        aria-label="기울임"
        className={[iconBtn, state.italic ? iconBtnActive : ''].join(' ')}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => dispatchCommand(FORMAT_TEXT_COMMAND, 'italic')}
      >
        <Italic className="h-4 w-4" strokeWidth={2} />
      </button>
      <button
        type="button"
        title="밑줄"
        aria-label="밑줄"
        className={[iconBtn, state.underline ? iconBtnActive : ''].join(' ')}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => dispatchCommand(FORMAT_TEXT_COMMAND, 'underline')}
      >
        <Underline className="h-4 w-4" strokeWidth={2} />
      </button>
      <button
        type="button"
        title="인라인 코드"
        aria-label="인라인 코드"
        className={[iconBtn, state.code ? iconBtnActive : ''].join(' ')}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => dispatchCommand(FORMAT_TEXT_COMMAND, 'code')}
      >
        <Code className="h-4 w-4" strokeWidth={2} />
      </button>

      <div className="relative inline-flex">
        <button
          type="button"
          title="링크"
          aria-label="링크"
          ref={linkTriggerRef}
          className={[iconBtn, openPanel === 'link' ? iconBtnActive : ''].join(' ')}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOpenPanel((p) => (p === 'link' ? null : 'link'))}
        >
          <Link2 className="h-4 w-4" strokeWidth={2} />
        </button>
        <PortalPanel
          open={openPanel === 'link'}
          anchorRef={linkTriggerRef as unknown as React.RefObject<HTMLElement | null>}
          portalRoot={portalRoot ?? document.body}
          className="fixed z-[500] flex min-w-[240px] flex-col gap-2 rounded-lg border border-slate-200 bg-white p-3 shadow-lg"
          panelRef={linkPanelRef}
        >
          <label className="text-xs text-slate-500" htmlFor="lexical-toolbar-link-url">
            URL
          </label>
          <input
            id="lexical-toolbar-link-url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onFocus={() => {
              linkUrlInputFocusedRef.current = true;
            }}
            onBlur={() => {
              linkUrlInputFocusedRef.current = false;
            }}
            className="rounded border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-blue-500"
            placeholder="https://..."
          />
          <button
            type="button"
            className="rounded-md bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              editor.focus();
              editor.dispatchCommand(TOGGLE_LINK_COMMAND, linkUrl.trim() === '' ? null : linkUrl.trim());
              setOpenPanel(null);
            }}
          >
            적용
          </button>
        </PortalPanel>
      </div>

      <ToolbarDivider />

      <div className="relative">
        <button
          type="button"
          title="글자색"
          data-testid="lexical-toolbar-fg-trigger"
          ref={fgTriggerRef}
          className={[triggerClass, openPanel === 'fg' ? 'ring-2 ring-blue-500' : ''].join(' ')}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOpenPanel((p) => (p === 'fg' ? null : 'fg'))}
        >
          <span className="text-sm font-semibold" style={{ color: fgHex, borderBottom: `3px solid ${fgHex}` }}>
            A
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
        </button>
        <PlaygroundColorPopover
          open={openPanel === 'fg'}
          value={fgPopoverValue}
          onChange={(h) => applyStyle({ color: h })}
          anchorRef={fgTriggerRef}
          portalRoot={portalRoot ?? document.body}
          panelRef={fgPanelRef}
        />
      </div>

      <div className="relative">
        <button
          type="button"
          title="배경색"
          aria-label="배경색"
          data-testid="lexical-toolbar-bg-trigger"
          ref={bgTriggerRef}
          className={[triggerClass, openPanel === 'bg' ? 'ring-2 ring-blue-500' : ''].join(' ')}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOpenPanel((p) => (p === 'bg' ? null : 'bg'))}
        >
          <span className="inline-flex flex-col items-center gap-0.5">
            <PaintBucket className="h-4 w-4 text-slate-700" strokeWidth={1.75} aria-hidden />
            <span
              className={`h-1 w-5 shrink-0 rounded-sm ${normalizeHexForPicker(bgHex, '#ffffff').toLowerCase() === '#ffffff' ? 'border border-slate-400' : 'border border-transparent'}`}
              style={{ backgroundColor: bgHex }}
              aria-hidden
            />
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
        </button>
        <PlaygroundColorPopover
          open={openPanel === 'bg'}
          value={bgPopoverValue}
          onChange={(h) => applyStyle({ 'background-color': h })}
          anchorRef={bgTriggerRef}
          portalRoot={portalRoot ?? document.body}
          panelRef={bgPanelRef}
        />
      </div>

      <div className="relative">
        <button
          type="button"
          className={triggerClass}
          title="추가 서식"
          ref={aaTriggerRef}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOpenPanel((p) => (p === 'aa' ? null : 'aa'))}
        >
          <span className="text-sm font-medium">Aa</span>
          <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
        </button>
        <PortalPanel
          open={openPanel === 'aa'}
          anchorRef={aaTriggerRef as unknown as React.RefObject<HTMLElement | null>}
          portalRoot={portalRoot ?? document.body}
          className="fixed z-[500] min-w-[16rem] rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
          panelRef={aaPanelRef}
        >
            {(
              [
                { label: '소문자', cmd: 'lowercase' as const, sc: 'Ctrl+Shift+1' },
                { label: '대문자', cmd: 'uppercase' as const, sc: 'Ctrl+Shift+2' },
                { label: '첫 글자 대문자', cmd: 'capitalize' as const, sc: 'Ctrl+Shift+3' },
              ] as const
            ).map((row) => (
              <button
                key={row.cmd}
                type="button"
                className="flex w-full items-center justify-between gap-4 px-3 py-2 text-left text-sm hover:bg-slate-100"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  dispatchCommand(FORMAT_TEXT_COMMAND, row.cmd);
                  setOpenPanel(null);
                }}
              >
                <span>{row.label}</span>
                <span className="text-xs text-slate-400">{row.sc}</span>
              </button>
            ))}
            <button
              type="button"
              className="flex w-full items-center justify-between gap-4 px-3 py-2 text-left text-sm hover:bg-slate-100"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                dispatchCommand(FORMAT_TEXT_COMMAND, 'strikethrough');
                setOpenPanel(null);
              }}
            >
              <span className="flex items-center gap-2">
                <Strikethrough className="h-4 w-4" />
                취소선
              </span>
              <span className="text-xs text-slate-400">Ctrl+Shift+X</span>
            </button>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-4 px-3 py-2 text-left text-sm hover:bg-slate-100"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                dispatchCommand(FORMAT_TEXT_COMMAND, 'subscript');
                setOpenPanel(null);
              }}
            >
              <span className="flex items-center gap-2">
                <Subscript className="h-4 w-4" />
                아래첨자
              </span>
              <span className="text-xs text-slate-400">Ctrl+,</span>
            </button>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-4 px-3 py-2 text-left text-sm hover:bg-slate-100"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                dispatchCommand(FORMAT_TEXT_COMMAND, 'superscript');
                setOpenPanel(null);
              }}
            >
              <span className="flex items-center gap-2">
                <Superscript className="h-4 w-4" />
                위첨자
              </span>
              <span className="text-xs text-slate-400">Ctrl+.</span>
            </button>
            <button
              type="button"
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-100"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                dispatchCommand(FORMAT_TEXT_COMMAND, 'highlight');
                setOpenPanel(null);
              }}
            >
              형광펜
            </button>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-4 px-3 py-2 text-left text-sm hover:bg-slate-100"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                clearFormatting(editor);
                setOpenPanel(null);
              }}
            >
              <span>서식 지우기</span>
              <span className="text-xs text-slate-400">Ctrl+\</span>
            </button>
        </PortalPanel>
      </div>

      <ToolbarDivider />

      <div className="relative" ref={tableAnchorRef}>
        <button
          type="button"
          className={iconBtn}
          title="테이블 삽입"
          aria-label="테이블 삽입"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setOpenPanel(null);
            setShowTablePicker((v) => !v);
          }}
        >
          <Table2 className="h-4 w-4 text-slate-600" strokeWidth={1.75} />
        </button>
        <TablePicker
          open={showTablePicker}
          anchorRef={tableAnchorRef}
          onClose={() => setShowTablePicker(false)}
          onPick={(rows, cols) => {
            editor.focus();
            // 테이블 픽커 클릭으로 selection이 비거나 툴바로 이동해 no-op이 되는 케이스가 있어,
            // 목록 삽입과 동일하게 Range selection을 보정한 뒤 다음 프레임에 커맨드를 보낸다.
            editor.update(() => {
              ensureRangeSelectionForBlockFormat();
            });
            requestAnimationFrame(() => {
              editor.dispatchCommand(INSERT_TABLE_COMMAND, {
                rows: String(rows),
                columns: String(cols),
                includeHeaders: true,
              });
            });
            setShowTablePicker(false);
          }}
          portalRoot={portalRoot ?? document.body}
        />
      </div>

      <button
        type="button"
        className={iconBtn}
        title="가로 구분선 삽입"
        aria-label="가로 구분선 삽입"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          editor.focus();
          dispatchCommand(INSERT_HORIZONTAL_RULE_COMMAND, undefined);
          setShowTablePicker(false);
        }}
      >
        <Minus className="h-4 w-4 text-slate-600" strokeWidth={1.75} />
      </button>

      <button
        type="button"
        className={[iconBtn, state.blockType === 'code' ? iconBtnActive : ''].join(' ')}
        title="코드 블록"
        aria-label="코드 블록"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setShowTablePicker(false);
          applyBlockType(editor, 'code', readToolbarBlockTypeFromEditor(editor));
        }}
      >
        <Code className="h-4 w-4 text-slate-600" strokeWidth={1.75} />
      </button>

      <button
        type="button"
        className={[iconBtn, state.blockType === 'quote' ? iconBtnActive : ''].join(' ')}
        title="인용구"
        aria-label="인용구"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setShowTablePicker(false);
          applyBlockType(editor, 'quote', readToolbarBlockTypeFromEditor(editor));
        }}
      >
        <Quote className="h-4 w-4 text-slate-600" strokeWidth={1.75} />
      </button>

      <ToolbarDivider />

      <div className="relative">
        <button
          type="button"
          data-testid="lexical-toolbar-align-trigger"
          ref={alignTriggerRef}
          className={triggerClass}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOpenPanel((p) => (p === 'align' ? null : 'align'))}
        >
          <AlignToolbarIcon className="h-4 w-4 text-slate-600" strokeWidth={1.75} />
          <span className="max-w-[8rem] truncate" title={alignLabel}>{alignLabel}</span>
          <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
        </button>
        <PortalPanel
          open={openPanel === 'align'}
          anchorRef={alignTriggerRef as unknown as React.RefObject<HTMLElement | null>}
          portalRoot={portalRoot ?? document.body}
          className="fixed z-[500] min-w-[15rem] rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
          align="right"
          panelRef={alignPanelRef}
        >
            {ALIGN_MENU.map((row) => (
              <button
                key={row.value}
                type="button"
                className={[
                  'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50',
                  state.align === row.value ? 'bg-slate-50 ring-1 ring-slate-900' : '',
                ].join(' ')}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  dispatchCommand(FORMAT_ELEMENT_COMMAND, row.value);
                  setOpenPanel(null);
                }}
              >
                <span className="flex items-center gap-2">
                  <row.Icon className="h-4 w-4 text-slate-600" />
                  {row.label}
                </span>
                {row.shortcut ? <span className="text-xs text-slate-400">{row.shortcut}</span> : null}
              </button>
            ))}
            <div className="my-1 h-px bg-slate-200" />
            <button
              type="button"
              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                dispatchCommand(OUTDENT_CONTENT_COMMAND, undefined);
                setOpenPanel(null);
              }}
            >
              <span className="flex items-center gap-2">
                <Outdent className="h-4 w-4" />
                내어쓰기
              </span>
              <span className="text-xs text-slate-400">Ctrl+[</span>
            </button>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                dispatchCommand(INDENT_CONTENT_COMMAND, undefined);
                setOpenPanel(null);
              }}
            >
              <span className="flex items-center gap-2">
                <IndentIncrease className="h-4 w-4" />
                들여쓰기
              </span>
              <span className="text-xs text-slate-400">Ctrl+]</span>
            </button>
        </PortalPanel>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2 pl-2">
        <button
          type="button"
          className="inline-flex h-8 shrink-0 items-center rounded-md border border-slate-200 bg-white px-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onToggleSource}
          title={sourceMode ? 'HTML 보기' : '소스보기'}
        >
          {sourceMode ? 'HTML 보기' : '소스보기'}
        </button>
      </div>
        </div>
      </div>
    </div>
  );
}
