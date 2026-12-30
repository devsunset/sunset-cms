'use client';

import { CmsBlockView } from '../../Dynamic';
import { blockRootAttrs } from '../../publish/block-root';
import type { BlockViewProps, LayoutRowData, StudioBlock } from '../../types';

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

function LayoutColumn({
  blocks,
  gap,
}: Readonly<{ blocks: readonly StudioBlock[]; gap: string }>) {
  return (
    <div className={cn('flex min-w-0 flex-col', gap)}>
      {blocks.map((child) => (
        <div key={child.id} className="min-w-0">
          <CmsBlockView block={child} />
        </div>
      ))}
    </div>
  );
}

export function LayoutRowBlockView({
  blockId,
  data,
  rootProps,
}: BlockViewProps<LayoutRowData>) {
  // 좌/우 열을 열 단위로 쌓는다(개수가 달라도 오른쪽 블록이 왼쪽 열로 넘어가지 않는다).
  return (
    <section
      {...blockRootAttrs(
        rootProps,
        cn('grid min-w-0', GAP_CLASS[data.gap], RATIO_GRID[data.ratio]),
      )}
      data-studio-block-id={blockId}
      aria-label="행 레이아웃"
    >
      <LayoutColumn blocks={data.columns.left} gap={GAP_CLASS[data.gap]} />
      <LayoutColumn blocks={data.columns.right} gap={GAP_CLASS[data.gap]} />
    </section>
  );
}
