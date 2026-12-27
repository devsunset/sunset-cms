import type { ReactNode } from 'react';

import { CmsBlockView } from './dynamic';
import type { StudioBlock } from './types';

type CmsBlocksRendererProps = Readonly<{
  blocks: readonly StudioBlock[];
  emptyFallback?: ReactNode;
}>;

export function CmsBlocksRenderer({ blocks, emptyFallback = null }: CmsBlocksRendererProps) {
  if (blocks.length === 0) {
    return <>{emptyFallback}</>;
  }
  return (
    <div className="space-y-4">
      {blocks.map((block) => {
        return <CmsBlockView key={block.id} block={block} />;
      })}
    </div>
  );
}

