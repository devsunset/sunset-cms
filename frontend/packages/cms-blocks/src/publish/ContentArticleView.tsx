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

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

/** metadata.page.meta.category — 공개 화면 카테고리 칩. 없으면 빈 문자열. */
export function articleCategoryLabel(
  metadata: Record<string, unknown> | null | undefined,
): string {
  if (!isRecord(metadata) || !isRecord(metadata.page) || !isRecord(metadata.page.meta)) {
    return '';
  }
  const category = metadata.page.meta.category;
  return typeof category === 'string' ? category.trim() : '';
}

/** metadata.page.seo.description — 제목 아래 리드 문단. URL 경로는 쓰지 않는다. */
export function articleLeadText(
  metadata: Record<string, unknown> | null | undefined,
): string {
  if (!isRecord(metadata) || !isRecord(metadata.page) || !isRecord(metadata.page.seo)) {
    return '';
  }
  const description = metadata.page.seo.description;
  if (typeof description !== 'string') return '';
  const plain = description.replaceAll(/<[^>]*>/g, ' ').replaceAll(/\s+/g, ' ').trim();
  return plain.startsWith('/') || plain.startsWith('http') ? '' : plain;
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
      <article className="mx-auto w-full max-w-4xl">
        <div className="overflow-hidden rounded-3xl border border-border bg-card text-card-foreground shadow-sm">
          <header className="border-b border-border px-6 py-8 sm:px-10">
            <h1 className="break-keep text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{title}</h1>
          </header>
          <div className="sunset-article-body overflow-x-hidden px-6 py-8 sm:px-10">
            {await articleBodyFromDraft(blocks, title, sanitize)}
          </div>
        </div>
      </article>
    );
  }

  if (props.variant === 'page') {
    const { title, metadata, beforeCard } = props;
    const body = await articleBodyFromRecord(metadata, title, sanitize);
    const category = articleCategoryLabel(metadata);
    const lead = articleLeadText(metadata);
    return (
      <article className="mx-auto w-full max-w-4xl">
        {beforeCard}
        <div className="overflow-hidden rounded-3xl border border-border bg-card text-card-foreground shadow-sm">
          <header className="border-b border-border px-6 py-8 sm:px-10">
            {category ? (
              <p className="inline-flex rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">
                {category}
              </p>
            ) : null}
            <h1 className="mt-3 break-keep text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{title}</h1>
            {lead ? (
              <p className="mt-3 break-keep text-base leading-relaxed text-muted-foreground">{lead}</p>
            ) : null}
          </header>
          <div className="sunset-article-body overflow-x-hidden px-6 py-8 sm:px-10">{body}</div>
        </div>
      </article>
    );
  }

  const { title, createdAt, status, metadata, beforeCard } = props;
  const body = await articleBodyFromRecord(metadata, title, sanitize);
  const dateLabel = formatArticleDate(createdAt);
  const statusLabel = articleStatusLabel(status);
  const category = articleCategoryLabel(metadata);
  const lead = articleLeadText(metadata);
  return (
    <article className="mx-auto w-full max-w-4xl">
      {beforeCard}
      <div className="overflow-hidden rounded-3xl border border-border bg-card text-card-foreground shadow-sm">
        <header className="border-b border-border px-6 py-8 sm:px-10">
          {category ? (
            <p className="inline-flex rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">
              {category}
            </p>
          ) : null}
          <h1 className="mt-3 break-keep text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{title}</h1>
          {lead ? (
            <p className="mt-3 break-keep text-base leading-relaxed text-muted-foreground">{lead}</p>
          ) : null}
          {dateLabel || statusLabel ? (
            <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-4 text-sm text-muted-foreground">
              {dateLabel ? <span>게시일 {dateLabel}</span> : null}
              {statusLabel ? (
                <span className="inline-flex rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold">
                  {statusLabel}
                </span>
              ) : null}
            </p>
          ) : null}
        </header>
        <div className="sunset-article-body overflow-x-hidden px-6 py-8 sm:px-10">{body}</div>
      </div>
    </article>
  );
}
