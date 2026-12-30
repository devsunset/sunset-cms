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
  locale?: 'ko' | 'en';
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
  locale?: 'ko' | 'en';
}>;

type VariantDraft = Readonly<{
  variant: 'draft';
  title: string;
  blocks: readonly unknown[];
  updatedAt?: string | null;
  sanitizeHtml?: SanitizeHtmlFn;
}>;

export type ContentArticleViewProps = Readonly<
  VariantRecord | VariantPage | VariantDraft
>;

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
  if (
    !isRecord(metadata) ||
    !isRecord(metadata.page) ||
    !isRecord(metadata.page.meta)
  ) {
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
  if (
    !isRecord(metadata) ||
    !isRecord(metadata.page) ||
    !isRecord(metadata.page.seo)
  ) {
    return '';
  }
  const description = metadata.page.seo.description;
  if (typeof description !== 'string') return '';
  const plain = description
    .replaceAll(/<[^>]*>/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim();
  return plain.startsWith('/') || plain.startsWith('http') ? '' : plain;
}

/** 기본 템플릿 5종 구분: metadata.page.meta.contentType. */
export type ArticleContentType =
  'ARTICLE' | 'PAGE' | 'NOTICE' | 'FAQ' | 'GUIDE' | '';

export function articleContentType(
  metadata: Record<string, unknown> | null | undefined,
): ArticleContentType {
  const raw = pageMeta(metadata)?.contentType;
  const value = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  return value === 'ARTICLE' ||
    value === 'PAGE' ||
    value === 'NOTICE' ||
    value === 'FAQ' ||
    value === 'GUIDE'
    ? value
    : '';
}

/** metadata.page.meta.readingTimeMinutes — 1 이상 정수만. */
export function articleReadingTime(
  metadata: Record<string, unknown> | null | undefined,
): number {
  const raw = pageMeta(metadata)?.readingTimeMinutes;
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 1
    ? Math.round(raw)
    : 0;
}

/** metadata.page.meta.tags — 문자열 태그만, 최대 6개. */
/**
 * 게시물 본문 폭은 템플릿·콘텐츠 종류와 무관하게 전 화면 공통이다.
 * 운영 기준으로 960px 하나로 통일해 어떤 게시물을 열어도 시작선과 폭이 같다.
 */
const ARTICLE_WIDTH_CLASS = 'max-w-[var(--sunset-article-width,960px)]';

export function articleTags(
  metadata: Record<string, unknown> | null | undefined,
): string[] {
  const raw = pageMeta(metadata)?.tags;
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw
    .filter(
      (tag): tag is string => typeof tag === 'string' && tag.trim().length > 0,
    )
    .map((tag) => tag.trim())
    .filter((tag) => {
      const key = tag.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 6);
}

/** metadata.page.source.name — 출처/작성 주체 표기. */
export function articleSourceName(
  metadata: Record<string, unknown> | null | undefined,
): string {
  if (
    !isRecord(metadata) ||
    !isRecord(metadata.page) ||
    !isRecord(metadata.page.source)
  ) {
    return '';
  }
  const name = metadata.page.source.name;
  return typeof name === 'string' ? name.trim() : '';
}

/** metadata.page.meta.author → geo.authorName → source.name — 바이라인 작성자. */
export function articleAuthorName(
  metadata: Record<string, unknown> | null | undefined,
): string {
  const author = pageMeta(metadata)?.author;
  if (typeof author === 'string' && author.trim().length > 0)
    return author.trim();
  if (
    isRecord(metadata) &&
    isRecord(metadata.page) &&
    isRecord(metadata.page.geo)
  ) {
    const geoAuthor = metadata.page.geo.authorName;
    if (typeof geoAuthor === 'string' && geoAuthor.trim().length > 0) {
      return geoAuthor.trim();
    }
  }
  return articleSourceName(metadata);
}

/** metadata.page.meta.authorProfile — 조직·직책 표기(선택 시점 스냅샷). */
export function articleAuthorDetail(
  metadata: Record<string, unknown> | null | undefined,
): string {
  const profile = pageMeta(metadata)?.authorProfile;
  if (!isRecord(profile)) return '';
  return [profile.organization, profile.positionName]
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter((v) => v.length > 0)
    .join(' · ');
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
      <div className="border-border border-t">
        {groupNodes.map((group) => (
          <details
            key={group.index}
            open={group.index === 0}
            className="group border-border border-b last:border-b-0"
          >
            <summary className="hover:text-primary flex min-h-11 cursor-pointer list-none items-center gap-3 py-5 transition-colors [&::-webkit-details-marker]:hidden">
              <span
                aria-hidden="true"
                className="text-primary shrink-0 font-semibold"
              >
                Q.
              </span>
              <span className="text-foreground min-w-0 flex-1 text-lg leading-snug font-semibold tracking-tight break-keep">
                {group.question}
              </span>
              <span
                aria-hidden="true"
                className="text-muted-foreground shrink-0 transition-transform group-open:rotate-180"
              >
                ▾
              </span>
            </summary>
            <div className="pr-2 pb-6 pl-7">{group.answerNode}</div>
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
      return match
        ? {
            id: block.id,
            number: match[1],
            label: match[2] || headingText(block),
          }
        : null;
    })
    .filter(
      (step): step is { id: string; number: string; label: string } =>
        step !== null,
    );
  if (steps.length === 0) return renderBlocks(blocks, sanitizeHtml);
  const stepById = new Map(steps.map((step) => [step.id, step]));
  const body = await ContentBlockRenderer({
    blocks: [...blocks],
    sanitizeHtml,
    wrapBlock: ({ block, children }) => {
      const step = stepById.get(block.id);
      if (!step) return children;
      return (
        <div id={`guide-step-${step.number}`} className="scroll-mt-24">
          {children}
        </div>
      );
    },
  });
  return (
    <div className="space-y-8">
      <nav
        aria-label="가이드 단계 요약"
        className="border-border border-y py-5"
      >
        <p className="text-foreground text-lg font-semibold tracking-tight">
          이 가이드의 단계
        </p>
        <ol className="mt-3 grid gap-x-8 sm:grid-cols-2">
          {steps.map((step) => (
            <li key={step.id}>
              <a
                href={`#guide-step-${step.number}`}
                className="text-foreground hover:text-primary inline-flex min-h-11 items-center gap-3 text-[15px] transition-colors"
              >
                <span
                  aria-hidden="true"
                  className="text-primary shrink-0 text-sm font-semibold tabular-nums"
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

/**
 * 긴 기사 목차: 소제목(HEADING)이 3개 이상이면 본문 위에 목차를 두고
 * 각 소제목에 앵커를 붙인다(가이드 단계 목차와 같은 방식).
 */
async function tocBody(
  blocks: readonly AnyContentBlock[],
  sanitizeHtml: SanitizeHtmlFn,
): Promise<ReactNode> {
  const headings = blocks
    .filter(
      (block) => block.type === 'HEADING' && headingText(block).length > 0,
    )
    .map((block, index) => ({
      id: block.id,
      anchor: `article-heading-${index + 1}`,
      label: headingText(block),
    }));
  if (headings.length < 3) return renderBlocks(blocks, sanitizeHtml);
  const anchorById = new Map(headings.map((h) => [h.id, h.anchor]));
  const body = await ContentBlockRenderer({
    blocks: [...blocks],
    sanitizeHtml,
    wrapBlock: ({ block, children }) => {
      const anchor = anchorById.get(block.id);
      if (!anchor) return children;
      return (
        <div id={anchor} className="scroll-mt-24">
          {children}
        </div>
      );
    },
  });
  return (
    <div className="space-y-8">
      <nav aria-label="이 글의 목차" className="border-border border-y py-5">
        <p className="text-foreground text-lg font-semibold tracking-tight">
          이 글의 목차
        </p>
        <ol className="mt-3 grid gap-x-8 sm:grid-cols-2">
          {headings.map((heading, index) => (
            <li key={heading.id}>
              <a
                href={`#${heading.anchor}`}
                className="text-foreground hover:text-primary inline-flex min-h-11 items-center gap-3 text-[15px] transition-colors"
              >
                <span
                  aria-hidden="true"
                  className="text-primary shrink-0 text-sm font-semibold tabular-nums"
                >
                  {index + 1}
                </span>
                {heading.label}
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
    return (
      <div className="prose prose-sm text-muted-foreground max-w-none">
        내용 없음
      </div>
    );
  }
  const type = articleContentType(metadata);
  if (type === 'FAQ') return faqBody(visible, sanitizeHtml);
  if (type === 'GUIDE') return guideBody(visible, sanitizeHtml);
  return tocBody(visible, sanitizeHtml);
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
  return (
    <div className="prose prose-sm text-muted-foreground max-w-none">
      내용 없음
    </div>
  );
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
  const tags = articleTags(metadata);
  const author = articleAuthorName(metadata);
  const authorDetail = articleAuthorDetail(metadata);
  const readingTime = articleReadingTime(metadata);
  const isImportantNotice =
    type === 'NOTICE' &&
    tags.some((tag) => tag.includes('중요') || tag.includes('긴급'));
  const bylineParts: string[] = [];
  if (author)
    bylineParts.push(authorDetail ? `${author} (${authorDetail})` : author);
  if (dateLabel) bylineParts.push(`게시일 ${dateLabel}`);
  if (readingTime > 0) bylineParts.push(`읽는 시간 약 ${readingTime}분`);
  return (
    <header>
      {/* 게시물 제목은 큰 배너 모양 타이틀 컴포넌트로 보여 준다.
          배경·반경·정렬은 CSS 테마 키(.sunset-region-article-header)로 바꾼다. */}
      <div className="sunset-region-article-header relative isolate overflow-hidden rounded-[2rem] bg-[linear-gradient(120deg,hsl(var(--sunset-secondary)),hsl(var(--sunset-accent)))] px-6 py-12 sm:px-12 sm:py-16">
        <span
          aria-hidden
          className="absolute -top-28 -right-28 -z-10 h-56 w-56 rounded-full bg-[hsl(var(--sunset-primary)/0.06)]"
        />
        {category || isImportantNotice ? (
          <p className="flex flex-wrap items-center gap-x-3 text-xs font-bold tracking-[0.18em] text-[hsl(var(--sunset-primary))] uppercase">
            {category ? <span>{category}</span> : null}
            {isImportantNotice ? <span>중요</span> : null}
          </p>
        ) : null}
        <h1 className="text-foreground mt-3 max-w-3xl text-4xl leading-[1.15] font-bold tracking-tight break-keep sm:text-5xl">
          {title}
        </h1>
        {lead ? (
          <p className="text-muted-foreground mt-5 max-w-3xl text-lg leading-relaxed font-normal break-keep">
            {lead}
          </p>
        ) : null}
      </div>
      {bylineParts.length > 0 ? (
        <p className="border-border text-muted-foreground mt-6 border-b pb-6 text-sm">
          {bylineParts.map((part, index) => (
            <span key={part}>
              {index > 0 ? <span aria-hidden="true"> · </span> : null}
              <span
                className={
                  index === 0 && author
                    ? 'text-foreground font-medium'
                    : undefined
                }
              >
                {part}
              </span>
            </span>
          ))}
        </p>
      ) : null}
    </header>
  );
}

/** 태그는 본문 하단에 텍스트로만 표시한다(칩 장치 없음). */
function ArticleTags({
  metadata,
}: Readonly<{ metadata: Record<string, unknown> | null | undefined }>) {
  const tags = articleTags(metadata);
  if (tags.length === 0) return null;
  return (
    <ul
      aria-label="태그"
      className="border-border text-muted-foreground mt-2 flex flex-wrap gap-x-4 gap-y-2 border-t pt-6 text-sm"
    >
      {tags.map((tag) => (
        <li key={tag}>{`#${tag}`}</li>
      ))}
    </ul>
  );
}

/** 태그 바로 밑 작성자 컴포넌트. 작성자 정보가 없으면 표시하지 않는다. */
function ArticleAuthorCard({
  metadata,
}: Readonly<{ metadata: Record<string, unknown> | null | undefined }>) {
  const author = articleAuthorName(metadata);
  if (!author) return null;
  const detail = articleAuthorDetail(metadata);
  return (
    <section
      aria-label="작성자"
      className="border-border bg-muted/40 mt-6 flex items-center gap-4 rounded-2xl border p-5"
    >
      <span
        aria-hidden="true"
        className="bg-foreground text-background flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-semibold"
      >
        {author.slice(0, 1).toUpperCase()}
      </span>
      <div className="min-w-0">
        <p className="text-muted-foreground text-xs font-semibold tracking-[0.14em] uppercase">
          작성자
        </p>
        <p className="text-foreground mt-1 text-base font-semibold tracking-tight">
          {author}
        </p>
        {detail ? (
          <p className="text-muted-foreground mt-0.5 text-sm">{detail}</p>
        ) : null}
      </div>
    </section>
  );
}

export async function ContentArticleView(props: ContentArticleViewProps) {
  const sanitize = props.sanitizeHtml ?? sanitizeRichTextHtml;

  if (props.variant === 'draft') {
    const { title, blocks } = props;
    return (
      <article
        className={`sunset-screen-article sunset-region-article mx-auto w-full ${ARTICLE_WIDTH_CLASS}`}
      >
        <div>
          <header className="sunset-region-article-header relative isolate overflow-hidden rounded-[2rem] bg-[linear-gradient(120deg,hsl(var(--sunset-secondary)),hsl(var(--sunset-accent)))] px-6 py-12 sm:px-12 sm:py-16">
            <span
              aria-hidden
              className="absolute -top-28 -right-28 -z-10 h-56 w-56 rounded-full bg-[hsl(var(--sunset-primary)/0.06)]"
            />
            <h1 className="text-foreground max-w-3xl text-4xl leading-[1.15] font-bold tracking-tight break-keep sm:text-5xl">
              {title}
            </h1>
          </header>
          <div className="sunset-article-body overflow-x-hidden py-8 sm:py-10">
            {await articleBodyFromDraft(blocks, title, sanitize)}
          </div>
        </div>
      </article>
    );
  }

  const { title, metadata, beforeCard, afterCard } = props;
  const body = await articleBody(metadata, title, sanitize);
  const widthClass = ARTICLE_WIDTH_CLASS;
  const dateLabel = formatArticleDate(
    props.variant === 'page' ? props.publishedAt : props.createdAt,
  );
  return (
    <>
      {/* breadcrumb는 좁은 본문 폭이 아니라 메뉴·로고와 같은 셸 시작선에 맞춘다. */}
      {beforeCard}
      <article
        className={`sunset-screen-article sunset-region-article mx-auto w-full ${widthClass}`}
      >
        <ArticleHeader
          title={title}
          metadata={metadata}
          dateLabel={dateLabel}
        />
        <div className="sunset-article-body overflow-x-hidden py-8 sm:py-10">
          {body}
        </div>
        <ArticleTags metadata={metadata} />
        <ArticleAuthorCard metadata={metadata} />
        {afterCard}
      </article>
    </>
  );
}
