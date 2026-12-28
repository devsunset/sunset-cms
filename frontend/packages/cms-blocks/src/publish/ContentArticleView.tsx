import type { ReactNode } from 'react';

import { parseBlocksFromMetadata } from '../content/parse-metadata';
import { sanitizeRichTextHtml } from '../content/sanitize-rich-html';
import type { AnyContentBlock, SanitizeHtmlFn } from '../manifest';
import { ContentBlockRenderer } from './ContentBlockRenderer';

type VariantRecord = Readonly<{
  variant: 'record';
  title: string;
  createdAt: string;
  /** 공개 화면에는 게시 상태를 표시하지 않는다(호출부 호환용으로만 받는다). */
  status?: string;
  metadata: Record<string, unknown> | null | undefined;
  beforeCard?: ReactNode;
  afterCard?: ReactNode;
  sanitizeHtml?: SanitizeHtmlFn;
}>;

/**
 * 사이트 노드에 바인딩된 페이지(소개·공지·가이드·FAQ 등).
 * 게시일은 publishedAt(없으면 createdAt)을 넘긴 경우에만 표시한다.
 */
type VariantPage = Readonly<{
  variant: 'page';
  title: string;
  publishedAt?: string | null;
  metadata: Record<string, unknown> | null | undefined;
  beforeCard?: ReactNode;
  afterCard?: ReactNode;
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

function pageMeta(
  metadata: Record<string, unknown> | null | undefined,
): Record<string, unknown> | undefined {
  if (!isRecord(metadata) || !isRecord(metadata.page) || !isRecord(metadata.page.meta)) {
    return undefined;
  }
  return metadata.page.meta;
}

/** metadata.page.meta.category — 공개 화면 카테고리 칩. 없으면 빈 문자열. */
export function articleCategoryLabel(
  metadata: Record<string, unknown> | null | undefined,
): string {
  const category = pageMeta(metadata)?.category;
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

/** 기본 템플릿 5종 구분: metadata.page.meta.contentType. */
export type ArticleContentType = 'ARTICLE' | 'PAGE' | 'NOTICE' | 'FAQ' | 'GUIDE' | '';

export function articleContentType(
  metadata: Record<string, unknown> | null | undefined,
): ArticleContentType {
  const raw = pageMeta(metadata)?.contentType;
  const value = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  return value === 'ARTICLE' || value === 'PAGE' || value === 'NOTICE' || value === 'FAQ' || value === 'GUIDE'
    ? value
    : '';
}

function contentTypeLabel(type: ArticleContentType): string {
  switch (type) {
    case 'ARTICLE':
      return '기본 글';
    case 'PAGE':
      return '일반 페이지';
    case 'NOTICE':
      return '공지';
    case 'FAQ':
      return 'FAQ';
    case 'GUIDE':
      return '가이드';
    default:
      return '';
  }
}

/** metadata.page.meta.readingTimeMinutes — 1 이상 정수만. */
export function articleReadingTime(
  metadata: Record<string, unknown> | null | undefined,
): number {
  const raw = pageMeta(metadata)?.readingTimeMinutes;
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 1 ? Math.round(raw) : 0;
}

/** metadata.page.meta.tags — 문자열 태그만, 최대 6개. */
export function articleTags(
  metadata: Record<string, unknown> | null | undefined,
): string[] {
  const raw = pageMeta(metadata)?.tags;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0)
    .map((tag) => tag.trim())
    .slice(0, 6);
}

/** metadata.page.source.name — 출처/작성 주체 표기. */
export function articleSourceName(
  metadata: Record<string, unknown> | null | undefined,
): string {
  if (!isRecord(metadata) || !isRecord(metadata.page) || !isRecord(metadata.page.source)) {
    return '';
  }
  const name = metadata.page.source.name;
  return typeof name === 'string' ? name.trim() : '';
}

function headingText(block: AnyContentBlock): string {
  const data = block.data as { text?: unknown } | null;
  return typeof data?.text === 'string' ? data.text.trim() : '';
}

async function renderBlocks(
  blocks: readonly AnyContentBlock[],
  sanitizeHtml: SanitizeHtmlFn,
): Promise<ReactNode> {
  if (blocks.length === 0) return null;
  return ContentBlockRenderer({ blocks: [...blocks], sanitizeHtml });
}

/**
 * FAQ 템플릿: 질문 제목(HEADING) 단위로 묶어 Q 배지 아코디언으로 보여 준다.
 * 첫 질문은 펼쳐 두고, 나머지는 눌러서 펼친다(JS 없이 details 사용).
 */
async function faqBody(
  blocks: readonly AnyContentBlock[],
  sanitizeHtml: SanitizeHtmlFn,
): Promise<ReactNode> {
  const intro: AnyContentBlock[] = [];
  const groups: { question: string; answers: AnyContentBlock[] }[] = [];
  for (const block of blocks) {
    if (block.type === 'HEADING' && headingText(block).length > 0) {
      groups.push({
        question: headingText(block).replace(/^질문\s*[:：]\s*/, ''),
        answers: [],
      });
    } else if (groups.length > 0) {
      groups[groups.length - 1].answers.push(block);
    } else {
      intro.push(block);
    }
  }
  if (groups.length === 0) return renderBlocks(blocks, sanitizeHtml);
  const introNode = await renderBlocks(intro, sanitizeHtml);
  const groupNodes = await Promise.all(
    groups.map(async (group, index) => ({
      ...group,
      answerNode: await renderBlocks(group.answers, sanitizeHtml),
      index,
    })),
  );
  return (
    <div className="space-y-6">
      {introNode}
      <div className="overflow-hidden rounded-2xl border border-border">
        {groupNodes.map((group) => (
          <details
            key={group.index}
            open={group.index === 0}
            className="group border-b border-border last:border-b-0"
          >
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 px-5 py-4 transition-colors hover:bg-accent/40 [&::-webkit-details-marker]:hidden">
              <span
                aria-hidden="true"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground"
              >
                Q
              </span>
              <span className="min-w-0 flex-1 break-keep text-base font-bold leading-snug">
                {group.question}
              </span>
              <span
                aria-hidden="true"
                className="shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
              >
                ▾
              </span>
            </summary>
            <div className="border-t border-border bg-muted/30 px-5 py-5 pl-[3.75rem]">
              {group.answerNode}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}

const STEP_HEADING = /^(\d+)\s*단계\s*[:：]?\s*(.*)$/;

/**
 * 가이드 템플릿: 'N단계' 제목에 단계 번호 배지를 붙이고, 본문 위에
 * 단계 요약(목차)을 둔다. 단계 제목이 없으면 일반 본문과 같다.
 */
async function guideBody(
  blocks: readonly AnyContentBlock[],
  sanitizeHtml: SanitizeHtmlFn,
): Promise<ReactNode> {
  const steps = blocks
    .filter((block) => block.type === 'HEADING')
    .map((block) => {
      const match = STEP_HEADING.exec(headingText(block));
      return match ? { id: block.id, number: match[1], label: match[2] || headingText(block) } : null;
    })
    .filter((step): step is { id: string; number: string; label: string } => step !== null);
  if (steps.length === 0) return renderBlocks(blocks, sanitizeHtml);
  const stepById = new Map(steps.map((step) => [step.id, step]));
  const body = await ContentBlockRenderer({
    blocks: [...blocks],
    sanitizeHtml,
    wrapBlock: ({ block, children }) => {
      const step = stepById.get(block.id);
      if (!step) return children;
      return (
        <div id={`guide-step-${step.number}`} className="flex scroll-mt-24 items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground"
          >
            {step.number}
          </span>
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      );
    },
  });
  return (
    <div className="space-y-8">
      <nav aria-label="가이드 단계 요약" className="rounded-2xl border border-border bg-muted/40 px-5 py-4">
        <p className="text-sm font-bold">이 가이드의 단계</p>
        <ol className="mt-2.5 space-y-1.5">
          {steps.map((step) => (
            <li key={step.id}>
              <a
                href={`#guide-step-${step.number}`}
                className="inline-flex min-h-8 items-center gap-2.5 text-sm font-medium text-foreground transition-colors hover:text-primary"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-extrabold text-accent-foreground"
                >
                  {step.number}
                </span>
                {step.label}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      {body}
    </div>
  );
}

async function articleBody(
  metadata: Record<string, unknown> | null | undefined,
  title: string,
  sanitizeHtml: SanitizeHtmlFn,
): Promise<ReactNode> {
  const blocks = metadata ? parseBlocksFromMetadata(metadata) : null;
  const visible = blocks ? dropDuplicateTitleBlock(blocks, title) : [];
  if (visible.length === 0) {
    return <div className="prose prose-sm max-w-none text-muted-foreground">내용 없음</div>;
  }
  const type = articleContentType(metadata);
  if (type === 'FAQ') return faqBody(visible, sanitizeHtml);
  if (type === 'GUIDE') return guideBody(visible, sanitizeHtml);
  return renderBlocks(visible, sanitizeHtml);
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

function ArticleHeader({
  title,
  metadata,
  dateLabel,
}: Readonly<{
  title: string;
  metadata: Record<string, unknown> | null | undefined;
  dateLabel: string;
}>) {
  const category = articleCategoryLabel(metadata);
  const lead = articleLeadText(metadata);
  const type = articleContentType(metadata);
  const typeLabel = contentTypeLabel(type);
  const readingTime = articleReadingTime(metadata);
  const sourceName = articleSourceName(metadata);
  const tags = articleTags(metadata);
  const isImportantNotice =
    type === 'NOTICE' && tags.some((tag) => tag.includes('중요') || tag.includes('긴급'));
  const metaParts: string[] = [];
  if (dateLabel) metaParts.push(`게시일 ${dateLabel}`);
  if (readingTime > 0 && type !== 'PAGE') metaParts.push(`읽는 시간 약 ${readingTime}분`);
  if (sourceName && (type === 'ARTICLE' || type === 'NOTICE')) {
    metaParts.push(`출처 ${sourceName}`);
  }
  return (
    <header
      className={`border-b border-border px-6 py-8 sm:px-10 ${
        type === 'NOTICE' ? 'border-l-4 border-l-primary' : ''
      }`}
    >
      {category || typeLabel ? (
        <p className="flex flex-wrap items-center gap-2">
          {category ? (
            <span className="inline-flex rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">
              {category}
            </span>
          ) : null}
          {typeLabel && typeLabel !== category ? (
            <span className="inline-flex rounded-full border border-primary/40 px-3 py-1 text-xs font-bold text-primary">
              {typeLabel}
            </span>
          ) : null}
          {isImportantNotice ? (
            <span className="inline-flex rounded-full bg-destructive px-3 py-1 text-xs font-bold text-destructive-foreground">
              중요
            </span>
          ) : null}
        </p>
      ) : null}
      <h1 className="mt-3 break-keep text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
        {title}
      </h1>
      {lead ? (
        <p className="mt-3 break-keep text-base leading-relaxed text-muted-foreground">{lead}</p>
      ) : null}
      {metaParts.length > 0 ? (
        <p className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-border pt-4 text-sm text-muted-foreground">
          {metaParts.map((part, index) => (
            <span key={part} className="inline-flex items-center gap-2">
              {index > 0 ? <span aria-hidden="true">·</span> : null}
              {part}
            </span>
          ))}
        </p>
      ) : null}
      {tags.length > 0 ? (
        <ul aria-label="태그" className="mt-3 flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <li
              key={tag}
              className="inline-flex rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground"
            >
              #{tag}
            </li>
          ))}
        </ul>
      ) : null}
    </header>
  );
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

  const { title, metadata, beforeCard, afterCard } = props;
  const body = await articleBody(metadata, title, sanitize);
  const dateLabel = formatArticleDate(
    props.variant === 'page' ? props.publishedAt : props.createdAt,
  );
  return (
    <article className="mx-auto w-full max-w-4xl">
      {beforeCard}
      <div className="overflow-hidden rounded-3xl border border-border bg-card text-card-foreground shadow-sm">
        <ArticleHeader title={title} metadata={metadata} dateLabel={dateLabel} />
        <div className="sunset-article-body overflow-x-hidden px-6 py-8 sm:px-10">{body}</div>
      </div>
      {afterCard}
    </article>
  );
}
