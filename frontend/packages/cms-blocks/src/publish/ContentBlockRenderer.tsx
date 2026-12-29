import type { ComponentType, ReactNode } from 'react';

import { getBlockManifest } from '../generated/manifests';
import type { AnyContentBlock, ContentBlockViewProps, SanitizeHtmlFn } from '../manifest';
import {
  classNameForLayoutGap,
  classNameForLayoutRatio,
  layoutChildren,
  normalizeLayoutGap,
  normalizeLayoutRatio,
} from './layout-grid-classes';

export type WrapBlock = (args: {
  readonly block: AnyContentBlock;
  readonly children: ReactNode;
}) => ReactNode;

const serverViewCache = new Map<string, Promise<ComponentType<ContentBlockViewProps>>>();

async function loadServerView(type: string) {
  const cached = serverViewCache.get(type);
  if (cached) {
    return cached;
  }
  const p = (async () => {
    const m = getBlockManifest(type);
    if (!m) {
      const { UnsupportedContentView } = await import('../content/UnsupportedContentView');
      return UnsupportedContentView;
    }
    return await m.views.loadServer();
  })();
  serverViewCache.set(type, p);
  return p;
}

async function renderBlockNode(args: {
  readonly block: AnyContentBlock;
  readonly sanitizeHtml?: SanitizeHtmlFn;
  readonly wrapBlock?: WrapBlock;
}): Promise<ReactNode> {
  const { block, sanitizeHtml, wrapBlock } = args;

  if (block.type === 'LAYOUT_ROW') {
    const data: any = block.data ?? {};
    const ratio = normalizeLayoutRatio(data.ratio);
    const gap = normalizeLayoutGap(data.gap);
    const children: AnyContentBlock[] = layoutChildren<AnyContentBlock>(data);

    const renderedChildren = await Promise.all(
      children.map((child) => renderBlockNode({ block: child, sanitizeHtml, wrapBlock })),
    );
    const node = (
      <div className={`grid min-w-0 ${classNameForLayoutGap(gap)} ${classNameForLayoutRatio(ratio)}`}>
        {renderedChildren.map((n, i) => (
          <div key={children.at(i)?.id ?? String(i)} className="min-w-0">
            {n}
          </div>
        ))}
      </div>
    );
    return wrapBlock ? wrapBlock({ block, children: node }) : node;
  }

  const View = await loadServerView(block.type);
  const node = <View block={block} sanitizeHtml={sanitizeHtml} />;
  return wrapBlock ? wrapBlock({ block, children: node }) : node;
}

export async function ContentBlockRenderer({
  blocks,
  sanitizeHtml,
  wrapBlock,
}: {
  readonly blocks: readonly AnyContentBlock[];
  readonly sanitizeHtml?: SanitizeHtmlFn;
  readonly wrapBlock?: WrapBlock;
}) {
  const nodes = await Promise.all(
    blocks.map(async (b) => ({
      id: b.id,
      node: await renderBlockNode({ block: b, sanitizeHtml, wrapBlock }),
    })),
  );
  return (
    <div className="space-y-6">
      {nodes.map(({ id, node }) => (
        <div key={id}>{node}</div>
      ))}
    </div>
  );
}

