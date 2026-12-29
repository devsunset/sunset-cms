import type { ContentBlockViewProps } from '../../manifest';
import type { BlockViewProps } from '../../types';
import {
  getSimpleBlockDefinition,
  parseSimpleBlockData,
  safeHref,
  type SimpleBlockData,
  splitLines,
  splitPair,
} from './definitions';

/*
 * 단순 블록 12종 공개 뷰.
 * 흰 배경 + 잉크 + 앰버 1색, 디스플레이 600·본문 400, 헤어라인과 여백으로
 * 위계를 만든다. 브루탈리스트 격자·굵은 상단선(border-t-4)은 쓰지 않는다.
 */

function Title({
  text,
  className = 'text-lg font-semibold tracking-tight text-foreground',
}: Readonly<{ text: string; className?: string }>) {
  return text.trim().length > 0 ? <h3 className={className}>{text}</h3> : null;
}

function LinkButton({
  href,
  label,
  variant = 'secondary',
}: Readonly<{
  href: string;
  label: string;
  variant?: 'primary' | 'secondary' | 'onDark' | 'text';
}>) {
  const safe = safeHref(href);
  if (safe == null || label.trim().length === 0) return null;
  const external = /^https?:\/\//i.test(safe);
  let className =
    'inline-flex h-11 items-center rounded-full border border-input px-5 text-sm font-medium text-foreground transition-colors hover:border-foreground';
  if (variant === 'primary') {
    className =
      'inline-flex h-11 items-center rounded-full bg-foreground px-6 text-sm font-medium text-background transition-colors hover:bg-primary hover:text-primary-foreground';
  } else if (variant === 'onDark') {
    className =
      'inline-flex h-11 items-center rounded-full bg-white px-6 text-sm font-medium text-[hsl(var(--sunset-ink))] transition-colors hover:bg-[hsl(var(--sunset-amber))]';
  } else if (variant === 'text') {
    className =
      'inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline';
  }
  return (
    <a
      href={safe}
      {...(external ? { target: '_blank', rel: 'noreferrer noopener' } : {})}
      className={className}
    >
      {label}
    </a>
  );
}

function videoEmbedUrl(url: string): string | null {
  const yt = url.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/,
  );
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vm = url.match(/vimeo\.com\/(\d+)/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
  return null;
}

export function SimpleBlockContent({
  type,
  data,
}: Readonly<{ type: string; data: SimpleBlockData }>) {
  switch (type) {
    case 'GALLERY': {
      const items = splitLines(data.items ?? '')
        .map(splitPair)
        .filter(([src]) => safeHref(src) != null || src.startsWith('/'));
      if (items.length === 0) return null;
      return (
        <figure className="space-y-3">
          <Title text={data.title ?? ''} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {items.map(([src, alt]) => (
              <figure key={src} className="min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element -- 공개 갤러리는 운영자 지정 주소를 그대로 표시 */}
                <img
                  src={src}
                  alt={alt}
                  loading="lazy"
                  className="aspect-[4/3] w-full rounded-lg object-cover"
                />
              </figure>
            ))}
          </div>
        </figure>
      );
    }
    case 'VIDEO': {
      const url = (data.url ?? '').trim();
      if (url.length === 0) return null;
      const embed = videoEmbedUrl(url);
      return (
        <figure className="space-y-3">
          <Title text={data.title ?? ''} />
          <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
            {embed == null ? (
              <video
                src={url}
                controls
                preload="metadata"
                className="h-full w-full"
              />
            ) : (
              <iframe
                src={embed}
                title={data.title || '동영상'}
                className="h-full w-full"
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            )}
          </div>
          {(data.caption ?? '').trim().length > 0 ? (
            <figcaption className="text-muted-foreground text-sm">
              {data.caption}
            </figcaption>
          ) : null}
        </figure>
      );
    }
    case 'TABLE': {
      const rows = splitLines(data.rows ?? '').map((l) =>
        l.split('|').map((c) => c.trim()),
      );
      if (rows.length === 0) return null;
      const [head, ...body] = rows;
      return (
        <figure className="space-y-3">
          <Title text={data.title ?? ''} />
          <div className="border-border overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[28rem] border-collapse text-sm">
              <thead>
                <tr className="bg-muted">
                  {head.map((c, i) => (
                    <th
                      key={i}
                      scope="col"
                      className="text-foreground px-4 py-3 text-left font-semibold"
                    >
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {body.map((row, ri) => (
                  <tr
                    key={ri}
                    className="border-border hover:bg-muted/40 border-t transition-colors"
                  >
                    {row.map((c, ci) => (
                      <td
                        key={ci}
                        className="text-foreground/90 px-4 py-3 align-top leading-relaxed"
                      >
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </figure>
      );
    }
    case 'LIST': {
      const items = splitLines(data.items ?? '');
      if (items.length === 0) return null;
      if (data.style === 'number') {
        return (
          <ol className="text-foreground/90 marker:text-muted-foreground list-decimal space-y-2 pl-5 text-[15px] leading-relaxed marker:font-medium">
            {items.map((it) => (
              <li key={it} className="pl-1">
                {it}
              </li>
            ))}
          </ol>
        );
      }
      if (data.style === 'check') {
        return (
          <ul className="text-foreground/90 space-y-2 text-[15px] leading-relaxed">
            {items.map((it) => (
              <li key={it} className="flex gap-2.5">
                <span
                  aria-hidden
                  className="text-primary mt-0.5 shrink-0 font-semibold"
                >
                  ✓
                </span>
                <span>{it}</span>
              </li>
            ))}
          </ul>
        );
      }
      return (
        <ul className="text-foreground/90 marker:text-muted-foreground list-disc space-y-2 pl-5 text-[15px] leading-relaxed">
          {items.map((it) => (
            <li key={it} className="pl-1">
              {it}
            </li>
          ))}
        </ul>
      );
    }
    case 'CTA': {
      const hasText =
        (data.title ?? '').trim().length > 0 ||
        (data.text ?? '').trim().length > 0;
      if (!hasText && (data.label ?? '').trim().length === 0) return null;
      return (
        <section className="rounded-xl bg-[hsl(var(--sunset-ink))] px-6 py-8 text-white sm:px-10 sm:py-10">
          <Title
            text={data.title ?? ''}
            className="text-2xl leading-snug font-semibold tracking-tight break-keep text-white sm:text-[28px]"
          />
          {(data.text ?? '').trim().length > 0 ? (
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed break-keep text-white/70">
              {data.text}
            </p>
          ) : null}
          <div className="mt-6">
            <LinkButton
              href={data.href ?? ''}
              label={data.label ?? ''}
              variant="onDark"
            />
          </div>
        </section>
      );
    }
    case 'CARD': {
      const hasText =
        (data.title ?? '').trim().length > 0 ||
        (data.text ?? '').trim().length > 0;
      if (!hasText && (data.label ?? '').trim().length === 0) return null;
      return (
        <article className="border-border bg-card flex h-full flex-col rounded-xl border p-6">
          <Title text={data.title ?? ''} />
          {(data.text ?? '').trim().length > 0 ? (
            <p className="text-muted-foreground mt-2 flex-1 text-sm leading-relaxed break-keep">
              {data.text}
            </p>
          ) : null}
          <div className="mt-4">
            <LinkButton
              href={data.href ?? ''}
              label={data.label ?? ''}
              variant="text"
            />
          </div>
        </article>
      );
    }
    case 'ACCORDION': {
      const items = splitLines(data.items ?? '')
        .map(splitPair)
        .filter(([q]) => q.length > 0);
      if (items.length === 0) return null;
      return (
        <div className="border-border border-t">
          {items.map(([q, a]) => (
            <details key={q} className="group border-border border-b">
              <summary className="text-foreground hover:text-primary flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-4 text-base font-medium tracking-tight transition-colors [&::-webkit-details-marker]:hidden">
                {q}
                <span
                  aria-hidden
                  className="text-muted-foreground shrink-0 text-lg leading-none font-normal transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="text-muted-foreground pr-8 pb-5 text-[15px] leading-relaxed">
                {a}
              </p>
            </details>
          ))}
        </div>
      );
    }
    case 'TABS': {
      const items = splitLines(data.items ?? '')
        .map(splitPair)
        .filter(([t]) => t.length > 0);
      if (items.length === 0) return null;
      return (
        <div>
          <div
            role="tablist"
            aria-label="탭"
            className="border-border flex flex-wrap gap-x-6 border-b"
          >
            {items.map(([t], i) => (
              <a
                key={t}
                role="tab"
                aria-selected={i === 0}
                href={`#tab-${encodeURIComponent(t)}`}
                className={
                  i === 0
                    ? 'text-foreground -mb-px inline-flex min-h-11 items-center border-b-2 border-[hsl(var(--sunset-amber))] text-[15px] font-semibold'
                    : 'text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center text-[15px] transition-colors'
                }
              >
                {t}
              </a>
            ))}
          </div>
          <div className="space-y-6 py-6">
            {items.map(([t, body]) => (
              <section key={t} id={`tab-${encodeURIComponent(t)}`}>
                <h4 className="text-foreground text-base font-semibold tracking-tight">
                  {t}
                </h4>
                <p className="text-muted-foreground mt-1.5 text-[15px] leading-relaxed">
                  {body}
                </p>
              </section>
            ))}
          </div>
        </div>
      );
    }
    case 'DIVIDER':
      return (
        <div
          className="flex items-center gap-4 py-2"
          role="separator"
          aria-label={data.label || undefined}
        >
          <span className="bg-border h-px flex-1" />
          {(data.label ?? '').trim().length > 0 ? (
            <span className="text-muted-foreground text-xs font-medium tracking-[0.14em] uppercase">
              {data.label}
            </span>
          ) : null}
          <span className="bg-border h-px flex-1" />
        </div>
      );
    case 'CODE':
      if ((data.code ?? '').trim().length === 0) return null;
      return (
        <figure className="overflow-hidden rounded-xl bg-[hsl(var(--sunset-ink))]">
          {(data.language ?? '').trim().length > 0 ? (
            <figcaption className="border-b border-white/10 px-4 py-2 font-mono text-xs tracking-wide text-white/50 uppercase">
              {data.language}
            </figcaption>
          ) : null}
          <pre className="overflow-x-auto px-4 py-4 text-[13px] leading-relaxed text-white/90">
            <code>{data.code}</code>
          </pre>
        </figure>
      );
    case 'FILE_DOWNLOAD': {
      const safe = safeHref(data.href ?? '');
      if (safe == null) return null;
      return (
        <div className="border-border flex flex-wrap items-center justify-between gap-4 rounded-xl border px-5 py-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-muted-foreground h-6 w-6 shrink-0"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
              <path d="M14 3v5h5" />
            </svg>
            <div className="min-w-0">
              <p className="text-foreground truncate text-sm font-medium">
                {data.label || '파일 다운로드'}
              </p>
              {(data.description ?? '').trim().length > 0 ? (
                <p className="text-muted-foreground mt-0.5 text-xs">
                  {data.description}
                </p>
              ) : null}
            </div>
          </div>
          <a
            href={safe}
            download
            className="border-input text-foreground hover:border-foreground inline-flex h-11 shrink-0 items-center rounded-full border px-5 text-sm font-medium transition-colors"
          >
            다운로드
          </a>
        </div>
      );
    }
    case 'BANNER': {
      const hasText =
        (data.title ?? '').trim().length > 0 ||
        (data.text ?? '').trim().length > 0;
      if (!hasText && (data.label ?? '').trim().length === 0) return null;
      const tone =
        data.tone === 'warning'
          ? 'border-l-[hsl(var(--sunset-amber))] bg-[hsl(var(--sunset-amber)/0.08)]'
          : 'border-l-[hsl(var(--sunset-amber))] bg-muted/50';
      return (
        <section className={`rounded-r-xl border-l-2 px-5 py-5 ${tone}`}>
          <Title
            text={data.title ?? ''}
            className="text-foreground text-base font-semibold tracking-tight"
          />
          {(data.text ?? '').trim().length > 0 ? (
            <p className="text-muted-foreground mt-1.5 text-sm leading-relaxed break-keep">
              {data.text}
            </p>
          ) : null}
          <div className="mt-2">
            <LinkButton
              href={data.href ?? ''}
              label={data.label ?? ''}
              variant="text"
            />
          </div>
        </section>
      );
    }
    default:
      return null;
  }
}

export function createSimpleBlockView(type: string) {
  getSimpleBlockDefinition(type);
  return function SimpleBlockView({ data }: BlockViewProps<SimpleBlockData>) {
    return (
      <SimpleBlockContent type={type} data={parseSimpleBlockData(type, data)} />
    );
  };
}

export function createSimpleBlockServerView(type: string) {
  getSimpleBlockDefinition(type);
  return function SimpleBlockServerView({ block }: ContentBlockViewProps) {
    return (
      <SimpleBlockContent
        type={type}
        data={parseSimpleBlockData(type, block.data)}
      />
    );
  };
}
