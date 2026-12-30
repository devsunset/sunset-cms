import type { BlockRootProps, ContentBlockViewProps } from '../../manifest';
import { blockRootAttrs } from '../../publish/block-root';
import { resolveStoredAssetUrl } from '../../publish/publish-asset-urls';
import type { BlockViewProps } from '../../types';
import {
  getSimpleBlockDefinition,
  noticeDateIso,
  parseSimpleBlockData,
  safeHref,
  safeMediaUrl,
  type SimpleBlockData,
  splitLines,
  splitPair,
  splitTriple,
  videoEmbedUrl,
} from './definitions';
import { CodeCopyButton, TabsBlockView } from './InteractiveViews';

/*
 * 단순 블록 16종 공개 뷰.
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

export function SimpleBlockContent({
  type,
  data,
  rootProps,
}: Readonly<{
  type: string;
  data: SimpleBlockData;
  rootProps?: BlockRootProps;
}>) {
  switch (type) {
    case 'GALLERY': {
      const items = splitLines(data.items ?? '')
        .map(splitPair)
        .map(([src, alt]) => {
          const safe = safeMediaUrl(src);
          return [
            safe == null ? null : resolveStoredAssetUrl(safe),
            alt,
          ] as const;
        })
        .filter((item): item is readonly [string, string] => item[0] != null);
      if (items.length === 0) return null;
      return (
        <figure {...blockRootAttrs(rootProps, 'space-y-3')}>
          <Title text={data.title ?? ''} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {items.map(([src, alt], i) => (
              <figure key={`${src}-${i}`} className="min-w-0">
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
      const safeFileUrl = embed == null ? safeMediaUrl(url) : null;
      const fileUrl =
        safeFileUrl == null ? null : resolveStoredAssetUrl(safeFileUrl);
      if (embed == null && fileUrl == null) return null;
      return (
        <figure {...blockRootAttrs(rootProps, 'space-y-3')}>
          <Title text={data.title ?? ''} />
          <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
            {embed == null ? (
              <video
                src={fileUrl ?? ''}
                controls
                preload="metadata"
                className="h-full w-full"
              />
            ) : (
              <iframe
                src={embed}
                title={data.title || '동영상'}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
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
      // 행마다 셀 수가 달라도 열이 어긋나지 않게 가장 긴 행 기준으로 맞춘다.
      const colCount = Math.max(...rows.map((r) => r.length));
      const normalized = rows.map((r) => [
        ...r,
        ...Array<string>(colCount - r.length).fill(''),
      ]);
      const [head, ...body] = normalized;
      return (
        <figure {...blockRootAttrs(rootProps, 'space-y-3')}>
          <Title text={data.title ?? ''} />
          <div className="border-border overflow-x-auto rounded-lg border">
            <table className="w-full border-collapse text-sm">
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
          <ol
            {...blockRootAttrs(
              rootProps,
              'text-foreground/90 marker:text-muted-foreground list-decimal space-y-2 pl-5 text-[15px] leading-relaxed marker:font-medium',
            )}
          >
            {items.map((it, i) => (
              <li key={`${it}-${i}`} className="pl-1">
                {it}
              </li>
            ))}
          </ol>
        );
      }
      if (data.style === 'check') {
        return (
          <ul
            {...blockRootAttrs(
              rootProps,
              'text-foreground/90 space-y-2 text-[15px] leading-relaxed',
            )}
          >
            {items.map((it, i) => (
              <li key={`${it}-${i}`} className="flex gap-2.5">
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
        <ul
          {...blockRootAttrs(
            rootProps,
            'text-foreground/90 marker:text-muted-foreground list-disc space-y-2 pl-5 text-[15px] leading-relaxed',
          )}
        >
          {items.map((it, i) => (
            <li key={`${it}-${i}`} className="pl-1">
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
        <section
          {...blockRootAttrs(
            rootProps,
            'rounded-xl bg-[hsl(var(--sunset-ink))] px-6 py-8 text-white sm:px-10 sm:py-10',
          )}
        >
          <Title
            text={data.title ?? ''}
            className="text-2xl leading-snug font-semibold tracking-tight break-keep text-white sm:text-[28px]"
          />
          {(data.text ?? '').trim().length > 0 ? (
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed break-keep whitespace-pre-line text-white/70">
              {data.text}
            </p>
          ) : null}
          {safeHref(data.href ?? '') != null &&
          (data.label ?? '').trim().length > 0 ? (
            <div className="mt-6">
              <LinkButton
                href={data.href ?? ''}
                label={data.label ?? ''}
                variant="onDark"
              />
            </div>
          ) : null}
        </section>
      );
    }
    case 'CARD': {
      const hasText =
        (data.title ?? '').trim().length > 0 ||
        (data.text ?? '').trim().length > 0;
      if (!hasText && (data.label ?? '').trim().length === 0) return null;
      return (
        <article
          {...blockRootAttrs(
            rootProps,
            'border-border bg-card flex h-full flex-col rounded-xl border p-6',
          )}
        >
          <Title text={data.title ?? ''} />
          {(data.text ?? '').trim().length > 0 ? (
            <p className="text-muted-foreground mt-2 flex-1 text-sm leading-relaxed break-keep whitespace-pre-line">
              {data.text}
            </p>
          ) : null}
          {safeHref(data.href ?? '') != null &&
          (data.label ?? '').trim().length > 0 ? (
            <div className="mt-4">
              <LinkButton
                href={data.href ?? ''}
                label={data.label ?? ''}
                variant="text"
              />
            </div>
          ) : null}
        </article>
      );
    }
    case 'ACCORDION': {
      const items = splitLines(data.items ?? '')
        .map(splitPair)
        .filter(([q]) => q.length > 0);
      if (items.length === 0) return null;
      return (
        <div {...blockRootAttrs(rootProps, 'border-border border-t')}>
          {items.map(([q, a], i) => (
            <details key={`${q}-${i}`} className="group border-border border-b">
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
      return <TabsBlockView items={items} rootProps={rootProps} />;
    }
    case 'DIVIDER':
      return (
        <div
          {...blockRootAttrs(rootProps, 'flex items-center gap-4 py-2')}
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
        <figure
          {...blockRootAttrs(
            rootProps,
            'overflow-hidden rounded-xl bg-[hsl(var(--sunset-ink))]',
          )}
        >
          <figcaption className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2">
            <span className="font-mono text-xs tracking-wide text-white/50 uppercase">
              {(data.language ?? '').trim().length > 0 ? data.language : 'code'}
            </span>
            <CodeCopyButton code={data.code ?? ''} />
          </figcaption>
          <pre className="overflow-x-auto px-4 py-4 text-[13px] leading-relaxed text-white/90">
            <code>{data.code}</code>
          </pre>
        </figure>
      );
    case 'FILE_DOWNLOAD': {
      const safeHrefValue = safeHref(data.href ?? '');
      const safe =
        safeHrefValue == null ? null : resolveStoredAssetUrl(safeHrefValue);
      if (safe == null) return null;
      return (
        <div
          {...blockRootAttrs(
            rootProps,
            'border-border flex flex-wrap items-center justify-between gap-4 rounded-xl border px-5 py-4',
          )}
        >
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
      // 안내/공지/주의가 서로 다르게 보여야 한다(선택값이 화면에 반영).
      let tone = 'border-l-foreground/30 bg-muted/50';
      if (data.tone === 'notice') {
        tone =
          'border-l-[hsl(var(--sunset-amber))] bg-[hsl(var(--sunset-amber)/0.08)]';
      } else if (data.tone === 'warning') {
        tone =
          'border-l-4 border-l-[hsl(var(--sunset-amber))] bg-[hsl(var(--sunset-amber)/0.16)]';
      }
      return (
        <section
          {...blockRootAttrs(
            rootProps,
            `rounded-r-xl border-l-2 px-5 py-5 ${tone}`,
          )}
        >
          <Title
            text={data.title ?? ''}
            className="text-foreground text-base font-semibold tracking-tight"
          />
          {(data.text ?? '').trim().length > 0 ? (
            <p className="text-muted-foreground mt-1.5 text-sm leading-relaxed break-keep whitespace-pre-line">
              {data.text}
            </p>
          ) : null}
          {safeHref(data.href ?? '') != null &&
          (data.label ?? '').trim().length > 0 ? (
            <div className="mt-2">
              <LinkButton
                href={data.href ?? ''}
                label={data.label ?? ''}
                variant="text"
              />
            </div>
          ) : null}
        </section>
      );
    }
    case 'QUICK_LINKS': {
      const items = splitLines(data.items ?? '')
        .map(splitTriple)
        .filter(([name]) => name.length > 0);
      if (items.length === 0) return null;
      return (
        <section {...blockRootAttrs(rootProps, 'space-y-3')}>
          <Title text={data.title ?? ''} />
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {items.map(([name, description, href], i) => {
              const safe = href.length > 0 ? safeHref(href) : null;
              const externalProps =
                safe != null && /^https?:\/\//i.test(safe)
                  ? { target: '_blank', rel: 'noreferrer noopener' }
                  : {};
              const tileClass =
                'border-border bg-card flex h-full w-full flex-col rounded-xl border p-5';
              const tileBody = (
                <>
                  <span className="flex items-start justify-between gap-2">
                    <span className="text-foreground text-base font-semibold tracking-tight break-keep">
                      {name}
                    </span>
                    {safe == null ? null : (
                      <span
                        aria-hidden
                        className="text-muted-foreground group-hover:text-primary shrink-0 leading-6 transition-colors"
                      >
                        →
                      </span>
                    )}
                  </span>
                  {description.length > 0 ? (
                    <span className="text-muted-foreground mt-1.5 text-sm leading-relaxed break-keep">
                      {description}
                    </span>
                  ) : null}
                </>
              );
              return (
                <li key={`${name}-${i}`} className="min-w-0">
                  {safe == null ? (
                    <div className={tileClass}>{tileBody}</div>
                  ) : (
                    <a
                      href={safe}
                      {...externalProps}
                      className={`${tileClass} group hover:border-foreground transition-colors`}
                    >
                      {tileBody}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      );
    }
    case 'STATS': {
      const items = splitLines(data.items ?? '')
        .map(splitTriple)
        .filter(([name, value]) => name.length > 0 && value.length > 0);
      if (items.length === 0) return null;
      return (
        <section {...blockRootAttrs(rootProps, 'space-y-3')}>
          <Title text={data.title ?? ''} />
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {items.map(([name, value, sub], i) => (
              <li
                key={`${name}-${i}`}
                className="border-border bg-card flex h-full min-w-0 flex-col rounded-xl border p-5"
              >
                <span className="text-muted-foreground text-sm font-medium break-keep">
                  {name}
                </span>
                <span className="text-foreground mt-1.5 text-3xl font-semibold tracking-tight break-keep tabular-nums">
                  {value}
                </span>
                {sub.length > 0 ? (
                  <span className="text-muted-foreground mt-1.5 text-sm leading-relaxed break-keep">
                    {sub}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      );
    }
    case 'NOTICE_LIST': {
      const items = splitLines(data.items ?? '')
        .map(splitTriple)
        .filter(([title]) => title.length > 0);
      if (items.length === 0) return null;
      return (
        <section {...blockRootAttrs(rootProps, 'space-y-3')}>
          <Title text={data.title ?? ''} />
          <ul className="border-border border-t">
            {items.map(([title, date, href], i) => {
              const safe = href.length > 0 ? safeHref(href) : null;
              const externalProps =
                safe != null && /^https?:\/\//i.test(safe)
                  ? { target: '_blank', rel: 'noreferrer noopener' }
                  : {};
              const isoDate = noticeDateIso(date);
              const timeProps = isoDate == null ? {} : { dateTime: isoDate };
              const rowClass =
                'flex min-h-11 items-baseline justify-between gap-4 py-3.5';
              const rowBody = (
                <>
                  <span className="text-foreground group-hover:text-primary min-w-0 text-[15px] font-medium break-keep transition-colors">
                    {title}
                  </span>
                  {date.length > 0 ? (
                    <time
                      {...timeProps}
                      className="text-muted-foreground shrink-0 text-sm tabular-nums"
                    >
                      {isoDate ?? date}
                    </time>
                  ) : null}
                </>
              );
              return (
                <li key={`${title}-${i}`} className="border-border border-b">
                  {safe == null ? (
                    <div className={rowClass}>{rowBody}</div>
                  ) : (
                    <a
                      href={safe}
                      {...externalProps}
                      className={`${rowClass} group`}
                    >
                      {rowBody}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      );
    }
    case 'TITLE_BANNER': {
      const title = (data.title ?? '').trim();
      if (title.length === 0) return null;
      const eyebrow = (data.eyebrow ?? '').trim();
      const subtitle = (data.subtitle ?? '').trim();
      const safeImage = safeMediaUrl(data.image ?? '');
      const image = safeImage == null ? null : resolveStoredAssetUrl(safeImage);
      const centered = data.align === 'center';
      const onImage = image != null;
      return (
        <section
          {...blockRootAttrs(
            rootProps,
            'relative isolate overflow-hidden rounded-[2rem] bg-[linear-gradient(120deg,hsl(var(--sunset-secondary)),hsl(var(--sunset-accent)))] px-6 py-12 sm:px-12 sm:py-16',
          )}
        >
          {onImage ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- 운영자 지정 배경 이미지를 그대로 표시 */}
              <img
                src={image}
                alt=""
                aria-hidden
                loading="lazy"
                className="absolute inset-0 -z-20 h-full w-full object-cover"
              />
              <span
                aria-hidden
                className="absolute inset-0 -z-10 bg-[hsl(var(--sunset-ink)/0.55)]"
              />
            </>
          ) : (
            <span
              aria-hidden
              className="absolute -top-28 -right-28 -z-10 h-56 w-56 rounded-full bg-[hsl(var(--sunset-primary)/0.06)]"
            />
          )}
          <div
            className={
              centered ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl text-left'
            }
          >
            {eyebrow.length > 0 ? (
              <p
                className={`text-xs font-bold tracking-[0.18em] uppercase ${
                  onImage
                    ? 'text-white/85'
                    : 'text-[hsl(var(--sunset-primary))]'
                }`}
              >
                {eyebrow}
              </p>
            ) : null}
            <h2
              className={`mt-3 text-4xl leading-[1.15] font-bold tracking-tight break-keep sm:text-5xl ${
                onImage ? 'text-white' : 'text-foreground'
              }`}
            >
              {title}
            </h2>
            {subtitle.length > 0 ? (
              <p
                className={`mt-5 text-lg leading-relaxed break-keep whitespace-pre-line ${
                  onImage ? 'text-white/85' : 'text-muted-foreground'
                }`}
              >
                {subtitle}
              </p>
            ) : null}
            {safeHref(data.href ?? '') != null &&
            (data.label ?? '').trim().length > 0 ? (
              <div className="mt-8">
                <LinkButton
                  href={data.href ?? ''}
                  label={data.label ?? ''}
                  variant={onImage ? 'onDark' : 'primary'}
                />
              </div>
            ) : null}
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
  return function SimpleBlockView({
    data,
    rootProps,
  }: BlockViewProps<SimpleBlockData>) {
    return (
      <SimpleBlockContent
        type={type}
        data={parseSimpleBlockData(type, data)}
        rootProps={rootProps}
      />
    );
  };
}

export function createSimpleBlockServerView(type: string) {
  getSimpleBlockDefinition(type);
  return function SimpleBlockServerView({
    block,
    rootProps,
  }: ContentBlockViewProps) {
    return (
      <SimpleBlockContent
        type={type}
        data={parseSimpleBlockData(type, block.data)}
        rootProps={rootProps}
      />
    );
  };
}
