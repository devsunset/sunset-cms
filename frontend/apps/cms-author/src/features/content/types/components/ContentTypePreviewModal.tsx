'use client';

import { type ReactNode, useMemo } from 'react';

import {
  buildContentBlocksForTemplatePreview,
  buildStudioBlocksForTemplatePreview,
} from '@/features/content/types/lib/build-template-preview-blocks';
import { contentTypePreviewBlockElementId } from '@/features/content/types/lib/content-type-preview-block-anchor';
import type { ContentTypesDetail } from '@/features/content/types/types';
import { ModalShell } from '@/shared/components/ModalShell';

import { apiFetchJson } from '@sunset/api-common';
import {
  ClientContentBlockRenderer,
  getBlockDefinition,
  sanitizeRichTextHtml,
  type StudioBlock,
} from '@sunset/cms-blocks';
import { Button } from '@sunset/ui';
import { useQuery } from '@tanstack/react-query';

function summarizeStudioBlock(block: StudioBlock): string {
  const def = getBlockDefinition(block.type);
  return def?.summarize?.(block as never) ?? '';
}

function scrollPreviewToBlock(blockId: string) {
  const el = document.getElementById(contentTypePreviewBlockElementId(blockId));
  el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function ContentTypePreviewBlockWrap({
  block,
  children,
}: Readonly<{
  block: Readonly<{ id: string }>;
  children: ReactNode;
}>) {
  return <div id={contentTypePreviewBlockElementId(block.id)}>{children}</div>;
}

type ContentTypePreviewModalProps = Readonly<{
  open: boolean;
  contentTypeId: number | null;
  onClose: () => void;
}>;

export function ContentTypePreviewModal({ open, contentTypeId, onClose }: ContentTypePreviewModalProps) {
  const enabled = open && contentTypeId != null && contentTypeId > 0;

  const detailQuery = useQuery({
    queryKey: ['content-types', contentTypeId, 'preview-detail'],
    queryFn: async () => {
      const id = contentTypeId;
      if (id == null || id <= 0) {
        throw new Error('유형을 찾을 수 없습니다.');
      }
      const res = await apiFetchJson<ContentTypesDetail>(`/api/admin/content/types/${id}`);
      if (!res.success || res.data == null) {
        throw new Error(res.message ?? '콘텐츠 유형을 불러오지 못했습니다.');
      }
      return res.data;
    },
    enabled,
  });

  const previewBlocks = useMemo(() => {
    if (detailQuery.data == null) {
      return [];
    }
    return buildContentBlocksForTemplatePreview(detailQuery.data);
  }, [detailQuery.data]);

  const studioOutlineBlocks = useMemo(() => {
    if (detailQuery.data == null) {
      return [];
    }
    return buildStudioBlocksForTemplatePreview(detailQuery.data);
  }, [detailQuery.data]);

  const titleId = 'content-type-preview-title';

  let previewBody: ReactNode;
  if (detailQuery.isPending) {
    previewBody = <p className="px-4 py-10 text-center text-sm text-slate-500">불러오는 중…</p>;
  } else if (detailQuery.isError) {
    const msg = detailQuery.error instanceof Error ? detailQuery.error.message : '불러오지 못했습니다.';
    previewBody = <p className="px-4 py-10 text-center text-sm text-red-600">{msg}</p>;
  } else if (previewBlocks.length === 0) {
    previewBody = (
      <p className="px-4 py-10 text-center text-sm text-slate-500">
        표시할 템플릿 블록이 없습니다. 편집 화면에서 블록을 추가해 보세요.
      </p>
    );
  } else {
    previewBody = (
      <div className="flex min-h-0 min-w-0 flex-1 flex-col md:flex-row">
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-slate-50/80">
          <div className="p-4">
            <div className="mx-auto max-w-3xl">
              <ClientContentBlockRenderer
                blocks={previewBlocks}
                sanitizeHtml={sanitizeRichTextHtml}
                wrapBlock={ContentTypePreviewBlockWrap}
              />
            </div>
          </div>
        </div>
        <aside
          className="flex min-h-0 w-full shrink-0 flex-col border-t border-slate-200 bg-white md:w-80 md:border-l md:border-t-0"
          aria-labelledby="content-type-preview-outline-title"
        >
          <div className="border-b border-slate-100 px-3 py-3">
            <h3 id="content-type-preview-outline-title" className="text-sm font-semibold text-slate-900">
              캔버스 구조
            </h3>
          </div>
          <ul className="max-h-[40vh] min-h-0 flex-1 overflow-y-auto p-2 md:max-h-none">
            {studioOutlineBlocks.map((block, index) => {
              const def = getBlockDefinition(block.type);
              const label = def?.label ?? block.type;
              const summary = summarizeStudioBlock(block);
              const isLast = index === studioOutlineBlocks.length - 1;
              const branch = isLast ? '└' : '├';
              return (
                <li key={block.id}>
                  <button
                    type="button"
                    className="flex w-full items-start gap-2 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-slate-50"
                    onClick={() => {
                      scrollPreviewToBlock(block.id);
                    }}
                  >
                    <span className="w-4 shrink-0 pt-0.5 font-mono text-xs leading-none text-slate-400" aria-hidden>
                      {branch}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-slate-900">{label}</span>
                      <span className="mt-0.5 block truncate text-xs text-slate-500" title={summary}>
                        {summary}
                      </span>
                    </span>
                    <span className="shrink-0 rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-slate-600">
                      {index + 1}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>
    );
  }

  const showSplitChrome = !detailQuery.isPending && !detailQuery.isError && previewBlocks.length > 0;

  return (
    <ModalShell open={open} onClose={onClose} ariaLabelledBy={titleId} innerClassName="w-full max-w-6xl">
      <div className="flex max-h-[min(90vh,56rem)] w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="truncate text-base font-semibold text-slate-900"
              title={detailQuery.data?.name ?? undefined}
            >
              {detailQuery.data?.name ?? '콘텐츠 유형 미리보기'}
            </h2>
            {detailQuery.data?.description != null && detailQuery.data.description.trim().length > 0 ? (
              <p className="mt-0.5 line-clamp-2 text-xs text-slate-600" title={detailQuery.data.description}>{detailQuery.data.description}</p>
            ) : null}
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            닫기
          </Button>
        </header>

        {showSplitChrome ? (
          <div className="min-h-0 flex-1 overflow-hidden">{previewBody}</div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50/80">{previewBody}</div>
        )}
      </div>
    </ModalShell>
  );
}
