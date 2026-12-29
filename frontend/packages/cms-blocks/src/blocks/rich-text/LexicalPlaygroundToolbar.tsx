'use client';


import { HORIZONTAL_TEXT_STYLE } from './LexicalToolbarPanels';
import { LexicalToolbarPrimaryView } from './LexicalToolbarPrimaryView';
import { LexicalToolbarSecondaryView } from './LexicalToolbarSecondaryView';
import { useLexicalToolbarModel } from './useLexicalToolbarModel';
import { LexicalPlaygroundToolbarProps,LexicalPlaygroundToolbarTogglePayload } from './useLexicalToolbarModel';
export type { LexicalPlaygroundToolbarTogglePayload };

export function LexicalPlaygroundToolbar({
  sourceMode = false,
  onToggleSourceMode,
}: LexicalPlaygroundToolbarProps) {
  const model = useLexicalToolbarModel({ sourceMode, onToggleSourceMode });
  const { toolbarRef } = model;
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
        <LexicalToolbarPrimaryView model={model} />
        <LexicalToolbarSecondaryView model={model} />
        </div>
      </div>
    </div>
  );
}
