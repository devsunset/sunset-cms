import type { ReactNode } from 'react';

import { parseBlocksFromMetadata } from '../content/parse-metadata';
import { sanitizeRichTextHtml } from '../content/sanitize-rich-html';
import type { AnyContentBlock, SanitizeHtmlFn } from '../manifest';
import { ContentBlockRenderer } from './ContentBlockRenderer';

type VariantRecord = Readonly<{
  variant: 'record';
  title: string;
  createdAt: string;
  status: string;
  metadata: Record<string, unknown> | null | undefined;
  beforeCard?: ReactNode;
  sanitizeHtml?: SanitizeHtmlFn;
}>;

/**
 * 사이트 노드에 바인딩된 독립 페이지(예: 샘플 페이지·소개 페이지).
 * 콘텐츠 상세(record)와 달리 작성일·게시 상태 메타를 노출하지 않는다.
 */
type VariantPage = Readonly<{
  variant: 'page';
  title: string;
  metadata: Record<string, unknown> | null | undefined;
  beforeCard?: ReactNode;
  sanitizeHtml?: SanitizeHtmlFn;
}>;

type VariantDraft = Readonly<{
  variant: 'draft';
  title: string;
  blocks: readonly unknown[];
  updatedAt?: string | null;
  sanitizeHtml?: SanitizeHtmlFn;
}>;

export type ContentArticleViewProps = Readonly<VariantRecord | VariantPage | VariantDraft>;

/** 공개 화면 날짜: YYYY.MM.DD (ISO 원문·초 노출 금지). */
export function formatArticleDate(input: string | null | undefined): string {
  if (!input || input.trim() === '') return '';
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}

const STATUS_LABELS: Record<string, string> = {
  PUBLISHED: '게시됨',
  DRAFT: '임시저장',
  ARCHIVED: '보관됨',
  SCHEDULED: '게시 예약',
};

/** 상태 코드는 공개 화면에 그대로 노출하지 않는다. 모르는 코드는 숨긴다. */
export function articleStatusLabel(status: string | null | undefined): string {
  if (!status) return '';
  return STATUS_LABELS[status.trim().toUpperCase()] ?? '';
}

/** 본문 첫 블록이 페이지 제목과 같은 제목이면 중복 표시를 막기 위해 제외한다. */
export function dropDuplicateTitleBlock(
  blocks: readonly AnyContentBlock[],
  title: string,
): AnyContentBlock[] {
  const [first, ...rest] = blocks;
  if (!first || first.type !== 'HEADING') return [...blocks];
  const data = first.data as { text?: unknown } | null;
  const text = typeof data?.text === 'string' ? data.text.trim() : '';
  return text.length > 0 && text === title.trim() ? rest : [...blocks];
}

async function articleBodyFromRecord(
  metadata: Record<string, unknown> | null | undefined,
  title: string,
  sanitizeHtml: SanitizeHtmlFn,
) {
  const blocks = metadata ? parseBlocksFromMetadata(metadata) : null;
  const visible = blocks ? dropDuplicateTitleBlock(blocks, title) : [];
  if (visible.length > 0) {
    return ContentBlockRenderer({ blocks: visible, sanitizeHtml });
  }
  return <div className="prose prose-sm max-w-none text-muted-foreground">내용 없음</div>;
}

async function articleBodyFromDraft(
  blocks: readonly unknown[],
  title: string,
  sanitizeHtml: SanitizeHtmlFn,
) {
  const parsed = parseBlocksFromMetadata({ blocks }) ?? [];
  const visible = dropDuplicateTitleBlock(parsed, title);
  if (visible.length > 0) {
    return ContentBlockRenderer({ blocks: visible, sanitizeHtml });
  }
  return <div className="prose prose-sm max-w-none text-muted-foreground">내용 없음</div>;
}

export async function ContentArticleView(props: ContentArticleViewProps) {
  const sanitize = props.sanitizeHtml ?? sanitizeRichTextHtml;

  if (props.variant === 'draft') {
    const { title, blocks } = props;
    return (
      <article className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <div className="rounded-lg border border-border bg-card text-card-foreground">
          <header className="border-b border-border px-6 py-4">
            <h1 className="break-keep text-3xl font-extrabold tracking-tight">{title}</h1>
          </header>
          <div className="overflow-x-hidden px-6 py-4">
            {await articleBodyFromDraft(blocks, title, sanitize)}
          </div>
        </div>
      </article>
    );
  }

  if (props.variant === 'page') {
    const { title, metadata, beforeCard } = props;
    const body = await articleBodyFromRecord(metadata, title, sanitize);
    return (
      <article className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        {beforeCard}
        <div className="rounded-lg border border-border bg-card text-card-foreground">
          <header className="border-b border-border px-6 py-4">
            <h1 className="break-keep text-3xl font-extrabold tracking-tight">{title}</h1>
          </header>
          <div className="overflow-x-hidden px-6 py-4">{body}</div>
        </div>
      </article>
    );
  }

  const { title, createdAt, status, metadata, beforeCard } = props;
  const body = await articleBodyFromRecord(metadata, title, sanitize);
  const dateLabel = formatArticleDate(createdAt);
  const statusLabel = articleStatusLabel(status);
  const metaLabel = [dateLabel, statusLabel].filter(Boolean).join(' · ');
  return (
    <article className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      {beforeCard}
      <div className="rounded-lg border border-border bg-card text-card-foreground">
        <header className="border-b border-border px-6 py-4">
          <h1 className="break-keep text-3xl font-extrabold tracking-tight">{title}</h1>
          {metaLabel ? <p className="text-sm text-muted-foreground">{metaLabel}</p> : null}
        </header>
        <div className="overflow-x-hidden px-6 py-4">{body}</div>
      </div>
    </article>
  );
}
