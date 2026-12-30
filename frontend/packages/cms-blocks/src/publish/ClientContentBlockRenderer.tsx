'use client';

import React, { Suspense } from 'react';
import type { ReactNode } from 'react';

import { getBlockManifest } from '../generated/manifests';
import type { AnyContentBlock, SanitizeHtmlFn } from '../manifest';
import { sunsetBlockClassName } from './block-root';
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

const lazyCache = new Map<string, React.LazyExoticComponent<any>>();

function getLazyView(type: string) {
  const cached = lazyCache.get(type);
  if (cached) return cached;

  const manifest = getBlockManifest(type);
  const loader =
    manifest?.views.loadClient ??
    // client contexts must not import server-only modules; for now fall back to server loader for shared components
    manifest?.views.loadServer;

  const Lazy = React.lazy((async () => {
    if (!loader) {
      const mod = await import('../content/UnsupportedContentView');
      return { default: mod.UnsupportedContentView };
    }
    const C = await loader();
    return { default: C as any };
  }) as any) as React.LazyExoticComponent<any>;
  lazyCache.set(type, Lazy);
  return Lazy;
}

function LayoutRowClient({
  block,
  sanitizeHtml,
  wrapBlock,
}: {
  readonly block: AnyContentBlock;
  readonly sanitizeHtml?: SanitizeHtmlFn;
  readonly wrapBlock?: WrapBlock;
}) {
  const data: any = block.data ?? {};
  const ratio = normalizeLayoutRatio(data.ratio);
  const gap = normalizeLayoutGap(data.gap);
  const columns = layoutColumns<AnyContentBlock>(data);
  const gapClass = classNameForLayoutGap(gap);

  const node = (
    <div
      className={`${sunsetBlockClassName(block.type)} grid min-w-0 ${gapClass} ${classNameForLayoutRatio(ratio)}`}
      data-sunset-block={block.type}
    >
      {[columns.left, columns.right].map((column, columnIndex) => (
        <div key={columnIndex} className={`flex min-w-0 flex-col ${gapClass}`}>
          {column.map((child) => (
            <div key={child.id} className="min-w-0">
              <BlockNode
                block={child}
                sanitizeHtml={sanitizeHtml}
                wrapBlock={wrapBlock}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
  return wrapBlock ? wrapBlock({ block, children: node }) : node;
}

function BlockNode({
  block,
  sanitizeHtml,
  wrapBlock,
}: {
  readonly block: AnyContentBlock;
  readonly sanitizeHtml?: SanitizeHtmlFn;
  readonly wrapBlock?: WrapBlock;
}) {
  if (block.type === 'LAYOUT_ROW') {
    return (
      <LayoutRowClient
        block={block}
        sanitizeHtml={sanitizeHtml}
        wrapBlock={wrapBlock}
      />
    );
  }

  const Lazy = getLazyView(block.type);
  const LazyComp = Lazy as any;
  const node = (
    <div
      className={sunsetBlockClassName(block.type)}
      data-sunset-block={block.type}
    >
      <Suspense fallback={null}>
        <LazyComp block={block} sanitizeHtml={sanitizeHtml} />
      </Suspense>
    </div>
  );
  return wrapBlock ? wrapBlock({ block, children: node }) : node;
}

export function ClientContentBlockRenderer({
  blocks,
  sanitizeHtml,
  wrapBlock,
}: {
  readonly blocks: readonly AnyContentBlock[];
  readonly sanitizeHtml?: SanitizeHtmlFn;
  readonly wrapBlock?: WrapBlock;
}) {
  // 작성 미리보기도 공개 화면과 같은 본문 CSS(article.css)를 상속한다.
  return (
    <div className="sunset-region-article sunset-article-body space-y-6">
      {blocks.map((b) => (
        <div key={b.id}>
          <BlockNode
            block={b}
            sanitizeHtml={sanitizeHtml}
            wrapBlock={wrapBlock}
          />
        </div>
      ))}
    </div>
  );
}
