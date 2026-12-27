'use client';

import { CmsBlockView } from '../../dynamic';
import type { BlockViewProps, LayoutRowData } from '../../types';

import { cn } from '@sunset/ui';

const GAP_CLASS: Record<LayoutRowData['gap'], string> = {
  none: 'gap-0',
  sm: 'gap-2',
  md: 'gap-4',
  lg: 'gap-6',
};

const RATIO_GRID: Record<LayoutRowData['ratio'], string> = {
  '1:1': 'grid-cols-1 md:grid-cols-2',
  '1:2': 'grid-cols-1 md:grid-cols-[1fr_2fr]',
  '2:1': 'grid-cols-1 md:grid-cols-[2fr_1fr]',
};

function interleaveColumns(columns: LayoutRowData['columns']) {
  const { left, right } = columns;
  const out: Array<(typeof left)[number]> = [];
  const max = Math.max(left.length, right.length);
  for (let i = 0; i < max; i += 1) {
    const l = left.at(i);
    const r = right.at(i);
    if (l) out.push(l);
    if (r) out.push(r);
  }
  return out;
}

export function LayoutRowBlockView({ blockId, data }: BlockViewProps<LayoutRowData>) {
  const children = interleaveColumns(data.columns);
  return (
    <section
      className={cn('grid min-w-0', GAP_CLASS[data.gap], RATIO_GRID[data.ratio])}
      data-studio-block-id={blockId}
      aria-label="행 레이아웃"
    >
      {children.map((child) => (
        <div key={child.id} className="min-w-0">
          <CmsBlockView block={child} />
        </div>
      ))}
    </section>
  );
}
