'use client';

import type { StudioSerializedBlock } from '@/features/content/studio/lib/model/studio-blocks';
import { ModalShell } from '@/shared/components/ModalShell';

import { getBlockDefinition } from '@sunset/cms-blocks';

function summarizeBlock(block: StudioSerializedBlock): string {
  const def = getBlockDefinition(block.type);
  return def?.summarize?.(block as never) ?? '';
}

type StudioCanvasOutlineModalProps = Readonly<{
  open: boolean;
  onClose: () => void;
  blocks: readonly StudioSerializedBlock[];
  onPickBlock: (blockId: string) => void;
}>;

export function StudioCanvasOutlineModal({
  open,
  onClose,
  blocks,
  onPickBlock,
}: StudioCanvasOutlineModalProps) {
  return (
    <ModalShell open={open} onClose={onClose} ariaLabelledBy="studio-canvas-outline-title" innerClassName="w-full max-w-md">
      <div className="max-h-[min(92dvh,56rem)] min-w-0 overflow-y-auto overscroll-contain scroll-pb-8 rounded-lg border border-border bg-card p-4 pb-8 shadow-xl sm:p-6 sm:pb-8">
        <header className="mb-4 flex items-start justify-between gap-2">
          <div>
            <h2 id="studio-canvas-outline-title" className="text-base font-semibold text-foreground">
              캔버스 구조
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              위에서 아래 순서입니다. 항목을 누르면 해당 블록 위치로 스크롤합니다.
            </p>
          </div>
          <button
            type="button"
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={onClose}
            aria-label="닫기"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M6 6l12 12" strokeLinecap="round" />
              <path d="M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </header>
        <ul className="max-h-[min(24rem,55vh)] overflow-y-auto overscroll-contain scroll-pb-4 rounded-lg border border-border bg-muted/90 p-1 pb-2">
          {blocks.map((block, index) => {
            const def = getBlockDefinition(block.type);
            const label = def?.label ?? block.type;
            const summary = summarizeBlock(block);
            const isLast = index === blocks.length - 1;
            const branch = isLast ? '└' : '├';
            return (
              <li key={block.id}>
                <button
                  type="button"
                  className="flex w-full items-start gap-2 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-card"
                  onClick={() => {
                    onPickBlock(block.id);
                    onClose();
                  }}
                >
                  <span className="w-4 shrink-0 pt-0.5 font-mono text-xs leading-none text-muted-foreground" aria-hidden>
                    {branch}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-foreground">{label}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground" title={summary}>
                      {summary}
                    </span>
                  </span>
                  <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground">
                    {index + 1}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </ModalShell>
  );
}
