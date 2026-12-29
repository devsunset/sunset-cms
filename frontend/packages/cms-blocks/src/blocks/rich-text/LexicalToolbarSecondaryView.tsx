'use client';

import { FORMAT_ELEMENT_COMMAND, FORMAT_TEXT_COMMAND, INDENT_CONTENT_COMMAND, OUTDENT_CONTENT_COMMAND } from 'lexical';
import { ChevronDown, Code, IndentIncrease, Minus, Outdent, PaintBucket, Quote, Strikethrough, Subscript, Superscript, Table2 } from 'lucide-react';

import { applyBlockType,clearFormatting, ensureRangeSelectionForBlockFormat, normalizeHexForPicker } from './LexicalToolbarFormat';
import { ALIGN_MENU } from './LexicalToolbarOptions';
import { PlaygroundColorPopover, PortalPanel, TablePicker,ToolbarDivider } from './LexicalToolbarPanels';
import { readToolbarBlockTypeFromEditor } from './LexicalToolbarStateSync';
import { useLexicalToolbarModel } from './useLexicalToolbarModel';

import { INSERT_HORIZONTAL_RULE_COMMAND } from '@lexical/react/LexicalHorizontalRuleNode';
import { INSERT_TABLE_COMMAND } from '@lexical/table';

type LexicalToolbarSecondaryViewProps = Readonly<{ model: ReturnType<typeof useLexicalToolbarModel> }>;

export function LexicalToolbarSecondaryView({ model }: LexicalToolbarSecondaryViewProps) {
  const { editor, state, showTablePicker, setShowTablePicker, openPanel, setOpenPanel, portalRoot, tableAnchorRef, fgTriggerRef, bgTriggerRef, aaTriggerRef, alignTriggerRef, aaPanelRef, alignPanelRef, fgPanelRef, bgPanelRef, applyStyle, dispatchCommand, alignLabel, AlignToolbarIcon, fgHex, bgHex, fgPopoverValue, bgPopoverValue, triggerClass, iconBtn, iconBtnActive, onToggleSource, sourceMode } = model;
  return (
    <>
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
    </>
  );
}
