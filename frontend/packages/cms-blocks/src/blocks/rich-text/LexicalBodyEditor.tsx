'use client';

import { type RefObject, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { $createParagraphNode, $getRoot, type EditorState, type EditorThemeClasses, type LexicalEditor } from 'lexical';

import { LexicalPlaygroundToolbar } from './LexicalPlaygroundToolbar';
import { LexicalTableActionMenuPlugin } from './LexicalTableActionMenuPlugin';
import { LexicalTableCellResizerPlugin } from './LexicalTableCellResizerPlugin';
import { LexicalTableHoverActionsV2Plugin } from './LexicalTableHoverActionsV2Plugin';

import { CodeHighlightNode, CodeNode } from '@lexical/code';
import { $generateHtmlFromNodes, $generateNodesFromDOM } from '@lexical/html';
import { AutoLinkNode, LinkNode } from '@lexical/link';
import { ListItemNode, ListNode } from '@lexical/list';
import { AutoLinkPlugin, createLinkMatcherWithRegExp } from '@lexical/react/LexicalAutoLinkPlugin';
import { CheckListPlugin } from '@lexical/react/LexicalCheckListPlugin';
import { ClickableLinkPlugin } from '@lexical/react/LexicalClickableLinkPlugin';
import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { HorizontalRuleNode } from '@lexical/react/LexicalHorizontalRuleNode';
import { HorizontalRulePlugin } from '@lexical/react/LexicalHorizontalRulePlugin';
import { LinkPlugin } from '@lexical/react/LexicalLinkPlugin';
import { ListPlugin } from '@lexical/react/LexicalListPlugin';
import { DEFAULT_TRANSFORMERS, MarkdownShortcutPlugin } from '@lexical/react/LexicalMarkdownShortcutPlugin';
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { SelectionAlwaysOnDisplay } from '@lexical/react/LexicalSelectionAlwaysOnDisplay';
import { TabIndentationPlugin } from '@lexical/react/LexicalTabIndentationPlugin';
import { TablePlugin } from '@lexical/react/LexicalTablePlugin';
import { HeadingNode, QuoteNode } from '@lexical/rich-text';
import { TableCellNode, TableNode, TableRowNode } from '@lexical/table';

const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

function prettyPrintHtml(html: string): string {
  const trimmed = html.trim();
  if (trimmed.length === 0) return '';
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(trimmed, 'text/html');
    const root = doc.body;

    const formatNode = (node: Node, depth: number): string => {
      const indent = '  '.repeat(depth);
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent ?? '';
        // Lexical 산출물의 텍스트는 span 안에 들어가므로, 라인 노이즈를 줄이기 위해 공백만인 텍스트는 제거
        if (text.trim().length === 0) return '';
        return `${indent}${text.trim()}\n`;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return '';

      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();

      const attrs = Array.from(el.attributes)
        .map((a) => `${a.name}="${a.value.replaceAll('"', '&quot;')}"`)
        .join(' ');
      const open = attrs.length > 0 ? `<${tag} ${attrs}>` : `<${tag}>`;

      if (VOID_TAGS.has(tag)) {
        return `${indent}${open}\n`;
      }

      const children = Array.from(el.childNodes)
        .map((c) => formatNode(c, depth + 1))
        .join('');

      const hasChildren = children.trim().length > 0;
      if (!hasChildren) {
        return `${indent}${open}</${tag}>\n`;
      }

      return `${indent}${open}\n${children}${indent}</${tag}>\n`;
    };

    const out = Array.from(root.childNodes)
      .map((n) => formatNode(n, 0))
      .join('')
      .trimEnd();
    return out;
  } catch {
    return trimmed;
  }
}

function applyHtmlToEditor(editor: LexicalEditor, html: string) {
  editor.update(() => {
    const root = $getRoot();
    root.clear();
    try {
      const parser = new DOMParser();
      const dom = parser.parseFromString(html, 'text/html');
      const nodes = $generateNodesFromDOM(editor, dom);
      if (nodes.length > 0) {
        root.append(...nodes);
      } else {
        root.append($createParagraphNode());
      }
    } catch (e) {
      console.error('[LexicalBodyEditor] HTML 소스를 적용하지 못했습니다. 빈 단락으로 대체합니다.', e);
      root.clear();
      root.append($createParagraphNode());
    }
  });
}

const AUTO_LINK_MATCHERS = [createLinkMatcherWithRegExp(/https?:\/\/[^\s<>"{}|\\^`[\]]+/)];

const EDITOR_THEME: EditorThemeClasses = {
  ltr: 'ltr',
  rtl: 'rtl',
  root: 'lexical-root',
  paragraph: 'lexical-paragraph',
  quote: 'lexical-quote',
  heading: {
    h1: 'lexical-h1',
    h2: 'lexical-h2',
    h3: 'lexical-h3',
  },
  hr: 'lexical-hr',
  hrSelected: 'lexical-hr-selected',
  code: 'lexical-code-block',
  link: 'lexical-link',
  indent: 'lexical-indent',
  list: {
    ul: 'lexical-ul',
    ol: 'lexical-ol',
    checklist: 'lexical-checklist',
    listitem: 'lexical-listitem',
    listitemChecked: 'lexical-listitem-checked',
    listitemUnchecked: 'lexical-listitem-unchecked',
    nested: { listitem: 'lexical-nested-listitem' },
    olDepth: ['lexical-ol-d1', 'lexical-ol-d2', 'lexical-ol-d3', 'lexical-ol-d4', 'lexical-ol-d5'],
  },
  text: {
    bold: 'font-bold',
    italic: 'italic',
    underline: 'lexical-text-underline',
    strikethrough: 'lexical-text-strikethrough',
    underlineStrikethrough: 'lexical-text-underline lexical-text-strikethrough',
    code: 'lexical-inline-code',
    subscript: 'lexical-sub',
    superscript: 'lexical-sup',
    highlight: 'lexical-text-highlight',
    /* FORMAT_TEXT_COMMAND lowercase/uppercase/capitalize — 편집 DOM에 반영되려면 테마 클래스 필수 */
    lowercase: 'lexical-text-lowercase',
    uppercase: 'lexical-text-uppercase',
    capitalize: 'lexical-text-capitalize',
  },
  table: 'lexical-table',
  tableRow: 'lexical-table-row',
  tableCell: 'lexical-table-cell',
  tableCellHeader: 'lexical-table-cell-header',
  tableScrollableWrapper: 'lexical-table-scrollable-wrapper',
  tableSelection: 'lexical-table-selection',
  tableSelected: 'lexical-table-selected',
  tableCellSelected: 'lexical-table-cell-selected',
  tableCellActionButton: 'lexical-table-cell-action-button',
  tableCellActionButtonContainer: 'lexical-table-cell-action-button-container',
};

/** JSON 문자열 래핑·HTML 엔티티로만 직렬화된 마크업(&lt;p&gt;…) 복구. */
function normalizeHtmlInput(value: string): string {
  let v = value;
  if (v.startsWith('"') && v.endsWith('"')) {
    try {
      const parsed = JSON.parse(v);
      if (typeof parsed === 'string') {
        v = parsed;
      }
    } catch {
      // noop
    }
  }
  // metadata JSON/저장 경로에서 전체가 한 번 더 이스케이프된 경우 (DOMParser가 태그로 인식하지 못함)
  if (typeof document !== 'undefined' && /^\s*&lt;[a-zA-Z]/.test(v)) {
    const ta = document.createElement('textarea');
    let next = v;
    for (let i = 0; i < 3 && /^\s*&lt;[a-zA-Z]/.test(next); i += 1) {
      ta.innerHTML = next;
      next = ta.value;
    }
    return next;
  }
  return v;
}

/**
 * 저장본 HTML을 에디터에 주입합니다.
 *
 * - 편집 화면에서 `metadata.blocks`가 한 틱 늦게 내려오거나, 첫 렌더에 `data.html`이 비었다가
 *   채워지는 경우가 있어, **빈 상태로 한 번 그린 뒤** 내용이 오면 그때 DOM→Lexical 로드한다.
 * - 한번 비어 있지 않은 HTML을 적용한 뒤(`loaded`)에는 prop 변경으로 root를 덮어쓰지 않는다
 *   (매 키입력마다 부모가 `html`을 갱신하므로, 그 이후에는 Lexical 내부 상태가 진실값).
 * - 슬롯/문서 전환은 부모 `key=lexical-body-${slot.id}` 로 리마운트한다.
 */
function InitialHtmlPlugin({
  html,
  onInitialApply,
}: Readonly<{ html: string; onInitialApply: () => void }>) {
  const [editor] = useLexicalComposerContext();
  const phaseRef = useRef<'pending' | 'empty' | 'loaded'>('pending');

  useLayoutEffect(() => {
    const finish = () => {
      queueMicrotask(() => {
        onInitialApply();
      });
    };

    if (phaseRef.current === 'loaded') {
      return;
    }

    const trimmed = html.trim();
    if (trimmed.length > 0) {
      phaseRef.current = 'loaded';
      editor.update(() => {
        const root = $getRoot();
        root.clear();
        try {
          const parser = new DOMParser();
          const dom = parser.parseFromString(html, 'text/html');
          const nodes = $generateNodesFromDOM(editor, dom);
          if (nodes.length > 0) {
            root.append(...nodes);
          } else {
            root.append($createParagraphNode());
          }
        } catch (e) {
          console.error('[LexicalBodyEditor] 초기 HTML을 불러오지 못했습니다. 빈 단락으로 대체합니다.', e);
          root.clear();
          root.append($createParagraphNode());
        }
      });
      finish();
      return;
    }

    if (phaseRef.current === 'pending') {
      phaseRef.current = 'empty';
      editor.update(() => {
        const root = $getRoot();
        root.clear();
        root.append($createParagraphNode());
      });
      finish();
    }
  }, [editor, html, onInitialApply]);

  return null;
}

export function LexicalBodyEditor({
  value,
  onChange,
}: Readonly<{
  value: unknown;
  onChange: (nextHtml: string) => void;
}>) {
  const editorLayoutRef = useRef<HTMLDivElement | null>(null);
  const [editorLayoutEl, setEditorLayoutEl] = useState<HTMLDivElement | null>(null);
  const assignEditorLayoutRef = useCallback((el: HTMLDivElement | null) => {
    editorLayoutRef.current = el;
    setEditorLayoutEl(el);
  }, []);
  const initialContent = useMemo(() => {
    if (typeof value === 'string') return normalizeHtmlInput(value);
    return '';
  }, [value]);

  const canEmitChangeRef = useRef(false);
  const onInitialHtmlApplied = useCallback(() => {
    canEmitChangeRef.current = true;
  }, []);

  const [sourceMode, setSourceMode] = useState(false);
  const [sourceHtml, setSourceHtml] = useState('');
  const [sourceRawHtml, setSourceRawHtml] = useState('');
  const [sourceDirty, setSourceDirty] = useState(false);

  return (
    <div
      className="min-w-0 max-w-full overflow-visible rounded-md border border-input bg-background px-3 py-2"
      data-testid="lexical-body-editor"
    >
      <LexicalComposer
        initialConfig={{
          namespace: 'cms-blocks-rich-text',
          theme: EDITOR_THEME,
          onError: (error) => {
            console.error('[LexicalBodyEditor]', error);
          },
          nodes: [
            HeadingNode,
            QuoteNode,
            ListNode,
            ListItemNode,
            LinkNode,
            AutoLinkNode,
            CodeNode,
            CodeHighlightNode,
            HorizontalRuleNode,
            TableNode,
            TableRowNode,
            TableCellNode,
          ],
        }}
      >
        <div ref={assignEditorLayoutRef} className="relative min-w-0">
          <LexicalPlaygroundToolbar
            sourceMode={sourceMode}
            onToggleSourceMode={({ editor, nextMode }) => {
              if (nextMode) {
                editor.getEditorState().read(() => {
                  const raw = $generateHtmlFromNodes(editor);
                  setSourceRawHtml(raw);
                  setSourceHtml(prettyPrintHtml(raw));
                  setSourceDirty(false);
                });
                setSourceMode(true);
                return;
              }
              const nextHtml = sourceDirty ? sourceHtml : sourceRawHtml;
              applyHtmlToEditor(editor, nextHtml);
              setSourceMode(false);
            }}
          />
          {sourceMode ? (
            <textarea
              value={sourceHtml}
              onChange={(e) => {
                setSourceDirty(true);
                setSourceHtml(e.target.value);
              }}
              spellCheck={false}
              className="min-h-48 w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs leading-relaxed text-slate-900 outline-none focus:border-blue-500"
            />
          ) : (
            <RichTextPlugin
              contentEditable={
                <ContentEditable className="lexical-editor min-h-48 w-full min-w-0 max-w-full break-words border-0 bg-transparent px-1 py-1 text-left [direction:ltr] [writing-mode:horizontal-tb] outline-none" />
              }
              placeholder={<div className="pointer-events-none px-1 py-1 text-sm text-muted-foreground">본문을 입력하세요.</div>}
              ErrorBoundary={LexicalErrorBoundary}
            />
          )}
          <HistoryPlugin />
          <SelectionAlwaysOnDisplay />
          <ListPlugin />
          <CheckListPlugin />
          <LinkPlugin />
          <ClickableLinkPlugin />
          <AutoLinkPlugin matchers={AUTO_LINK_MATCHERS} />
          <TablePlugin hasCellMerge hasCellBackgroundColor hasHorizontalScroll />
          <HorizontalRulePlugin />
          <TabIndentationPlugin />
          <MarkdownShortcutPlugin transformers={DEFAULT_TRANSFORMERS} />
          <InitialHtmlPlugin html={initialContent} onInitialApply={onInitialHtmlApplied} />
          <LexicalTableActionMenuPlugin anchorRef={editorLayoutRef as RefObject<HTMLElement | null>} cellMerge />
          <LexicalTableHoverActionsV2Plugin anchorEl={editorLayoutEl} />
          <LexicalTableCellResizerPlugin />
          <OnChangePlugin
            onChange={(editorState: EditorState, editor: LexicalEditor) => {
              if (!canEmitChangeRef.current) {
                return;
              }
              if (sourceMode) {
                return;
              }
              editorState.read(() => {
                onChange($generateHtmlFromNodes(editor));
              });
            }}
          />
        </div>
      </LexicalComposer>
    </div>
  );
}
