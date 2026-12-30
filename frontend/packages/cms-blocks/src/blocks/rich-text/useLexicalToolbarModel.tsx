'use client';

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { type LexicalEditor } from 'lexical';
import { $getSelection, $isRangeSelection } from 'lexical';
import { AlignLeft } from 'lucide-react';

import { normalizeHexForPicker } from './lexical-toolbar-format';
import { ALIGN_MENU,BLOCK_OPTIONS, DEFAULT_STATE, ToolbarState } from './lexical-toolbar-options';
import { syncLexicalPlaygroundToolbarFromEditor } from './lexical-toolbar-state-sync';
import { OpenPanel, useLexicalPlaygroundToolbarDismissPanels, useLexicalPlaygroundToolbarLifecycle } from './LexicalToolbarPanels';

import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $patchStyleText } from '@lexical/selection';

export type LexicalPlaygroundToolbarTogglePayload = Readonly<{
  editor: LexicalEditor;
  nextMode: boolean;
}>;

export type LexicalPlaygroundToolbarProps = Readonly<{
  sourceMode?: boolean;
  onToggleSourceMode?: (payload: LexicalPlaygroundToolbarTogglePayload) => void;
}>;

export function useLexicalToolbarModel({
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
  const iconBtnActive = 'bg-slate-100 text-slate-800';

  const onToggleSource = useCallback(() => {
    onToggleSourceMode?.({ editor, nextMode: !sourceMode });
  }, [editor, onToggleSourceMode, sourceMode]);

  return { editor, state, setState, showTablePicker, setShowTablePicker, openPanel, setOpenPanel, linkUrl, setLinkUrl, portalRoot, setPortalRoot, tableAnchorRef, toolbarRef, linkUrlInputFocusedRef, fgTriggerRef, bgTriggerRef, blockTriggerRef, fontTriggerRef, aaTriggerRef, alignTriggerRef, linkTriggerRef, blockPanelRef, fontPanelRef, aaPanelRef, alignPanelRef, linkPanelRef, fgPanelRef, bgPanelRef, mergeToolbar, syncToolbar, applyStyle, dispatchCommand, blockLabel, alignLabel, AlignToolbarIcon, fgHex, bgHex, fgPopoverValue, bgPopoverValue, triggerClass, iconBtn, iconBtnActive, onToggleSource, sourceMode, onToggleSourceMode };
}
