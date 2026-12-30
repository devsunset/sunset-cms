'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Info, ListTree } from 'lucide-react';

import { getContentDiff } from '@/features/content/content/services/content';
import { IconSearch } from '@/shared/components/UiIcons';
import { runWithGlobalLoading } from '@/shared/lib/global-loading-store';

import type {
  LiveBlockDiffStatus,
  RevisionBlockDiffStatus,
} from '../lib/block-diff-status';
import {
  buildLiveAndRevisionDiffMaps,
  mapRichTextHtmlByBlockId,
} from '../lib/block-diff-status';
import { MetadataJsonDiff } from './MetadataJsonDiff';
import { RichTextModifiedPlainMicroDiff } from './RichTextModifiedPlainMicroDiff';

import {
  type ClientBlockRendererWrapBlock,
  ClientContentBlockRenderer,
  parseBlocksFromMetadata,
  sanitizeRichTextHtml,
} from '@sunset/cms-blocks';

export type ContentRevisionDiffPanelProps = Readonly<{
  contentId: number | null;
}>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

function readStringField(
  target: Record<string, unknown> | undefined,
  key: string,
): string | null {
  if (target == null) {
    return null;
  }
  const v = Reflect.get(target, key);
  if (typeof v !== 'string') {
    return null;
  }
  const t = v.trim();
  return t.length > 0 ? t : null;
}

function liveWrapClass(status: LiveBlockDiffStatus): string {
  switch (status) {
    case 'unchanged':
      return 'rounded-lg border border-transparent';
    case 'modified':
      return 'rounded-lg border-2 border-amber-400 bg-muted p-2';
    case 'removed_in_revision':
      return 'rounded-lg border-2 border-rose-400 bg-muted p-2';
    default: {
      const _e: never = status;
      return _e;
    }
  }
}

function revisionWrapClass(status: RevisionBlockDiffStatus): string {
  switch (status) {
    case 'unchanged':
      return 'rounded-lg border border-transparent';
    case 'modified':
      return 'rounded-lg border-2 border-amber-400 bg-muted p-2';
    case 'added_in_revision':
      return 'rounded-lg border-2 border-emerald-500 bg-muted p-2';
    default: {
      const _e: never = status;
      return _e;
    }
  }
}

function statusLabelLive(status: LiveBlockDiffStatus): string | null {
  if (status === 'unchanged') {
    return null;
  }
  if (status === 'modified') {
    return '수정됨';
  }
  return '리비전에 없음';
}

function statusLabelRevision(status: RevisionBlockDiffStatus): string | null {
  if (status === 'unchanged') {
    return null;
  }
  if (status === 'modified') {
    return '수정됨';
  }
  return '라이브에 없음(추가)';
}

export function ContentRevisionDiffPanel({
  contentId,
}: ContentRevisionDiffPanelProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [liveRecord, setLiveRecord] = useState<Record<string, unknown> | null>(
    null,
  );
  const [revisionRecord, setRevisionRecord] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [noRevision, setNoRevision] = useState(false);
  const [tab, setTab] = useState<'structure' | 'metadata'>('structure');

  const openPreviewWindow = useCallback((url: string, name: string) => {
    // 같은 오리진 새 창: 쿠키/세션 그대로. (Preview는 /admin 경로라 middleware 보호도 유지)
    globalThis.open(url, name, 'popup,width=1280,height=900');
  }, []);

  const resetState = useCallback(() => {
    setErrorMessage(null);
    setLiveRecord(null);
    setRevisionRecord(null);
    setNoRevision(false);
    setTab('structure');
  }, []);

  useEffect(() => {
    if (contentId == null || contentId < 1) {
      resetState();
      return;
    }
    let cancelled = false;
    void (async () => {
      setErrorMessage(null);
      const res = await runWithGlobalLoading(() => getContentDiff(contentId));
      if (cancelled) {
        return;
      }
      if (!res.success) {
        setErrorMessage(res.message ?? 'Diff 조회에 실패했습니다.');
        setLiveRecord(null);
        setRevisionRecord(null);
        setNoRevision(false);
        return;
      }
      const payload = isRecord(res.data) ? res.data : {};
      const live = payload.live;
      const activeRevision = payload.activeRevision;
      if (!isRecord(live)) {
        setErrorMessage('라이브 콘텐츠 데이터 형식이 올바르지 않습니다.');
        setLiveRecord(null);
        setRevisionRecord(null);
        setNoRevision(false);
        return;
      }
      setLiveRecord(live);
      if (activeRevision == null || !isRecord(activeRevision)) {
        setRevisionRecord(null);
        setNoRevision(true);
        return;
      }
      setRevisionRecord(activeRevision);
      setNoRevision(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [contentId, resetState]);

  const liveMeta = liveRecord ?? undefined;
  const revMeta = revisionRecord ?? undefined;
  const liveTitle = readStringField(liveMeta, 'title');
  const liveSlug = readStringField(liveMeta, 'slug');
  const revTitle = readStringField(revMeta, 'title');
  const revSlug = readStringField(revMeta, 'slug');
  const titleChanged = liveTitle !== revTitle;
  const slugChanged = liveSlug !== revSlug;
  const contentIdInvalid = contentId == null || contentId < 1;

  const liveBlocks = useMemo(
    () => parseBlocksFromMetadata(liveMeta?.metadata ?? null) ?? [],
    [liveMeta],
  );
  const revisionBlocks = useMemo(
    () => parseBlocksFromMetadata(revMeta?.metadata ?? null) ?? [],
    [revMeta],
  );
  const { live: liveMap, revision: revisionMap } = useMemo(
    () => buildLiveAndRevisionDiffMaps(liveBlocks, revisionBlocks),
    [liveBlocks, revisionBlocks],
  );

  const richTextHtmlByIdLive = useMemo(
    () => mapRichTextHtmlByBlockId(liveBlocks),
    [liveBlocks],
  );
  const richTextHtmlByIdRevision = useMemo(
    () => mapRichTextHtmlByBlockId(revisionBlocks),
    [revisionBlocks],
  );

  const wrapLive: ClientBlockRendererWrapBlock = useCallback(
    ({ block, children }) => {
      const status = liveMap.get(block.id) ?? 'unchanged';
      const label = statusLabelLive(status);
      return (
        <div className={liveWrapClass(status)}>
          {label != null && (
            <p
              className="mb-1 text-[11px] font-medium text-slate-600"
              data-diff-label
            >
              {label}
            </p>
          )}
          {block.type === 'RICH_TEXT' && status === 'modified' ? (
            <RichTextModifiedPlainMicroDiff
              side="live"
              liveHtml={(block.data as any).html}
              revHtml={richTextHtmlByIdRevision.get(block.id) ?? ''}
              sanitizeHtml={sanitizeRichTextHtml}
              renderedPreview={children}
            />
          ) : (
            children
          )}
        </div>
      );
    },
    [liveMap, richTextHtmlByIdRevision],
  );

  const wrapRevision: ClientBlockRendererWrapBlock = useCallback(
    ({ block, children }) => {
      const status = revisionMap.get(block.id) ?? 'unchanged';
      const label = statusLabelRevision(status);
      return (
        <div className={revisionWrapClass(status)}>
          {label != null && (
            <p
              className="mb-1 text-[11px] font-medium text-slate-600"
              data-diff-label
            >
              {label}
            </p>
          )}
          {block.type === 'RICH_TEXT' && status === 'modified' ? (
            <RichTextModifiedPlainMicroDiff
              side="revision"
              liveHtml={richTextHtmlByIdLive.get(block.id) ?? ''}
              revHtml={(block.data as any).html}
              sanitizeHtml={sanitizeRichTextHtml}
              renderedPreview={children}
            />
          ) : (
            children
          )}
        </div>
      );
    },
    [revisionMap, richTextHtmlByIdLive],
  );

  return (
    <div className="space-y-3">
      <div className="-mx-2 border-b border-slate-200 px-2">
        <nav className="flex items-center gap-6" aria-label="Diff tabs">
          <button
            type="button"
            className={
              tab === 'structure'
                ? 'inline-flex items-center gap-1.5 border-b-2 border-slate-900 pb-2 text-sm font-semibold text-slate-900'
                : 'inline-flex items-center gap-1.5 border-b-2 border-transparent pb-2 text-sm font-medium text-slate-600 hover:text-slate-900'
            }
            onClick={() => setTab('structure')}
          >
            <ListTree className="h-3.5 w-3.5" aria-hidden />
            구조
          </button>
          <button
            type="button"
            className={
              tab === 'metadata'
                ? 'inline-flex items-center gap-1.5 border-b-2 border-slate-900 pb-2 text-sm font-semibold text-slate-900'
                : 'inline-flex items-center gap-1.5 border-b-2 border-transparent pb-2 text-sm font-medium text-slate-600 hover:text-slate-900'
            }
            onClick={() => setTab('metadata')}
          >
            <Info className="h-3.5 w-3.5" aria-hidden />
            메타정보
          </button>
        </nav>
      </div>

      {errorMessage != null && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-rose-800">
          {errorMessage}
        </p>
      )}

      {noRevision && errorMessage == null && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-foreground">
          활성 리비전이 없습니다. 라이브와 비교할 작업본이 없을 수 있습니다.
        </p>
      )}

      {tab === 'metadata' ? (
        <MetadataJsonDiff
          liveMetadata={liveMeta?.metadata ?? null}
          revisionMetadata={revMeta?.metadata ?? null}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="relative min-w-0 rounded-lg border border-slate-200 bg-slate-50/80 p-3">
            <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-600 uppercase">
              발행본
            </h3>
            <button
              type="button"
              className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50"
              title="발행본 미리보기 새 창 열기"
              aria-label="발행본 미리보기 열기"
              onClick={() => {
                if (contentIdInvalid) {
                  return;
                }
                openPreviewWindow(
                  `/admin/content/contents/preview/live-master/${contentId}`,
                  `content-live-master-preview-${contentId}`,
                );
              }}
            >
              <IconSearch className="h-4 w-4" />
            </button>
            <dl className="mb-3 space-y-1 text-sm">
              <div>
                <dt className="text-xs text-slate-500">제목</dt>
                <dd
                  className={
                    titleChanged
                      ? 'rounded bg-muted px-1 font-medium text-slate-900'
                      : 'text-slate-900'
                  }
                >
                  {liveTitle ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">슬러그</dt>
                <dd
                  className={
                    slugChanged
                      ? 'rounded bg-muted px-1 font-medium text-slate-900'
                      : 'text-slate-900'
                  }
                >
                  {liveSlug ?? '—'}
                </dd>
              </div>
            </dl>
            <ClientContentBlockRenderer
              blocks={liveBlocks}
              sanitizeHtml={sanitizeRichTextHtml}
              wrapBlock={wrapLive}
            />
          </section>

          <section className="relative min-w-0 rounded-lg border border-slate-200 bg-slate-50/80 p-3">
            <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-600 uppercase">
              작업 리비전
            </h3>
            <button
              type="button"
              className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              title="활성 리비전 미리보기 새 창 열기"
              aria-label="활성 리비전 미리보기 열기"
              disabled={noRevision || contentIdInvalid}
              onClick={() => {
                if (noRevision || contentIdInvalid) {
                  return;
                }
                openPreviewWindow(
                  `/admin/content/contents/preview/revision-master/${contentId}`,
                  `content-revision-preview-${contentId}`,
                );
              }}
            >
              <IconSearch className="h-4 w-4" />
            </button>
            <dl className="mb-3 space-y-1 text-sm">
              <div>
                <dt className="text-xs text-slate-500">제목</dt>
                <dd
                  className={
                    titleChanged
                      ? 'rounded bg-muted px-1 font-medium text-slate-900'
                      : 'text-slate-900'
                  }
                >
                  {revTitle ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">슬러그</dt>
                <dd
                  className={
                    slugChanged
                      ? 'rounded bg-muted px-1 font-medium text-slate-900'
                      : 'text-slate-900'
                  }
                >
                  {revSlug ?? '—'}
                </dd>
              </div>
            </dl>
            {noRevision ? (
              <p className="text-sm text-slate-500">
                표시할 리비전 본문이 없습니다.
              </p>
            ) : (
              <ClientContentBlockRenderer
                blocks={revisionBlocks}
                sanitizeHtml={sanitizeRichTextHtml}
                wrapBlock={wrapRevision}
              />
            )}
          </section>
        </div>
      )}
    </div>
  );
}
