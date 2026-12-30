'use client';

import { FORMAT_TEXT_COMMAND, REDO_COMMAND, UNDO_COMMAND } from 'lexical';
import { Bold, ChevronDown, Code, FileText, Italic, Link2, Minus, Plus, Redo2, Type, Underline, Undo2 } from 'lucide-react';

import { applyBlockType,clamp } from './lexical-toolbar-format';
import { BLOCK_OPTIONS,FONT_FAMILY_OPTIONS } from './lexical-toolbar-options';
import { readToolbarBlockTypeFromEditor } from './lexical-toolbar-state-sync';
import { PortalPanel,ToolbarDivider } from './LexicalToolbarPanels';
import { useLexicalToolbarModel } from './useLexicalToolbarModel';

import { TOGGLE_LINK_COMMAND } from '@lexical/link';

type LexicalToolbarPrimaryViewProps = Readonly<{ model: ReturnType<typeof useLexicalToolbarModel> }>;

export function LexicalToolbarPrimaryView({ model }: LexicalToolbarPrimaryViewProps) {
  const { editor, state, openPanel, setOpenPanel, linkUrl, setLinkUrl, portalRoot, linkUrlInputFocusedRef, blockTriggerRef, fontTriggerRef, linkTriggerRef, blockPanelRef, fontPanelRef, linkPanelRef, applyStyle, dispatchCommand, blockLabel, triggerClass, iconBtn, iconBtnActive } = model;
  return (
    <>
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
            className="rounded border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-slate-500"
            placeholder="https://..."
          />
          <button
            type="button"
            className="rounded-md bg-foreground px-3 py-1.5 text-sm text-background hover:opacity-90"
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

    </>
  );
}
