import type { ComponentType, ReactNode } from 'react';

import { getBlockManifest } from '../generated/manifests';
import type {
  AnyContentBlock,
  ContentBlockViewProps,
  SanitizeHtmlFn,
} from '../manifest';
import { blockRootAttrs, sunsetBlockRootProps } from './block-root';
import {
  classNameForLayoutGap,
  classNameForLayoutRatio,
  layoutColumns,
  normalizeLayoutGap,
  normalizeLayoutRatio,
} from './layout-grid-classes';

export type WrapBlock = (args: {
  readonly block: AnyContentBlock;
  readonly children: ReactNode;
}) => ReactNode;

const serverViewCache = new Map<
  string,
  Promise<ComponentType<ContentBlockViewProps>>
>();

async function loadServerView(type: string) {
  const cached = serverViewCache.get(type);
  if (cached) {
    return cached;
  }
  const p = (async () => {
    const m = getBlockManifest(type);
    if (!m) {
      const { UnsupportedContentView } =
        await import('../content/UnsupportedContentView');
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
    const columns = layoutColumns<AnyContentBlock>(data);
    const gapClass = classNameForLayoutGap(gap);
    const renderedColumns = await Promise.all(
      [columns.left, columns.right].map(async (column) =>
        Promise.all(
          column.map(async (child) => ({
            id: child.id,
            node: await renderBlockNode({
              block: child,
              sanitizeHtml,
              wrapBlock,
            }),
          })),
        ),
      ),
    );
    const node = (
      <div
        {...blockRootAttrs(
          sunsetBlockRootProps(block.type),
          `grid min-w-0 ${gapClass} ${classNameForLayoutRatio(ratio)}`,
        )}
      >
        {renderedColumns.map((column, columnIndex) => (
          <div
            key={columnIndex}
            className={`flex min-w-0 flex-col ${gapClass}`}
          >
            {column.map(({ id, node: childNode }) => (
              <div key={id} className="min-w-0">
                {childNode}
              </div>
            ))}
          </div>
        ))}
      </div>
    );
    return wrapBlock ? wrapBlock({ block, children: node }) : node;
  }

  const View = await loadServerView(block.type);
  // 래퍼 div 없이 실제 루트 요소에 테마 키를 붙인다(이중 테두리 방지).
  const node = (
    <View
      block={block}
      sanitizeHtml={sanitizeHtml}
      rootProps={sunsetBlockRootProps(block.type)}
    />
  );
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
