'use client';

import { type Dispatch, type RefObject, type SetStateAction, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { HexColorPicker } from 'react-colorful';
import { createPortal } from 'react-dom';
import { CAN_REDO_COMMAND, CAN_UNDO_COMMAND, COMMAND_PRIORITY_LOW, type LexicalEditor, SELECTION_CHANGE_COMMAND } from 'lexical';

import { normalizeHexForPicker } from './lexical-toolbar-format';
import { PRESET_COLORS, ToolbarState } from './lexical-toolbar-options';

export function ToolbarDivider() {
  return <span className="mx-1 h-7 w-px shrink-0 bg-slate-200" aria-hidden />;
}

export const HORIZONTAL_TEXT_STYLE: Readonly<React.CSSProperties> = {
  writingMode: 'horizontal-tb',
  textOrientation: 'mixed',
};

export function useFixedPopoverPosition(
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

export function PortalPanel({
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

export function PlaygroundColorPopover({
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
          className="w-28 rounded border border-slate-200 px-2 py-1 font-mono text-xs outline-none focus:border-slate-500"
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

export function TablePicker({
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
                  ? 'h-5 w-5 rounded border border-slate-500 bg-slate-100'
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

export type OpenPanel = 'block' | 'font' | 'align' | 'aa' | 'fg' | 'bg' | 'link' | null;

export function useLexicalPlaygroundToolbarDismissPanels(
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

export function useLexicalPlaygroundToolbarLifecycle(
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
