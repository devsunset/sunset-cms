import type { ContentBlockViewProps } from '../../manifest';
import type { BlockViewProps } from '../../types';
import { getSimpleBlockDefinition, parseSimpleBlockData, safeHref, type SimpleBlockData,splitLines, splitPair } from './definitions';

function Title({ text }: Readonly<{ text: string }>) {
  return text.trim().length > 0 ? (
    <h3 className="text-base font-semibold tracking-tight text-foreground">{text}</h3>
  ) : null;
}

function LinkButton({ href, label, primary }: Readonly<{ href: string; label: string; primary?: boolean }>) {
  const safe = safeHref(href);
  if (safe == null || label.trim().length === 0) return null;
  const external = /^https?:\/\//i.test(safe);
  return (
    <a href={safe} {...(external ? { target: '_blank', rel: 'noreferrer noopener' } : {})}
      className={primary
        ? 'inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90'
        : 'inline-flex h-9 items-center rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted'}>
      {label}
    </a>
  );
}

function videoEmbedUrl(url: string): string | null {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vm = url.match(/vimeo\.com\/(\d+)/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
  return null;
}

export function SimpleBlockContent({ type, data }: Readonly<{ type: string; data: SimpleBlockData }>) {
  switch (type) {
    case 'GALLERY': {
      const items = splitLines(data.items ?? '').map(splitPair).filter(([src]) => safeHref(src) != null || src.startsWith('/'));
      if (items.length === 0) return null;
      return (
        <figure className="space-y-3">
          <Title text={data.title ?? ''} />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {items.map(([src, alt]) => (
              // eslint-disable-next-line @next/next/no-img-element -- 공개 갤러리는 운영자 지정 주소를 그대로 표시
              <img key={src} src={src} alt={alt} loading="lazy" className="aspect-[4/3] w-full rounded-md border border-border object-cover" />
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
        <figure className="space-y-2">
          <Title text={data.title ?? ''} />
          <div className="aspect-video w-full overflow-hidden rounded-md border border-border bg-black">
            {embed == null ? (
              <video src={url} controls preload="metadata" className="h-full w-full" />
            ) : (
              <iframe src={embed} title={data.title || '동영상'} className="h-full w-full" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
            )}
          </div>
          {(data.caption ?? '').trim().length > 0 ? <figcaption className="text-sm text-muted-foreground">{data.caption}</figcaption> : null}
        </figure>
      );
    }
    case 'TABLE': {
      const rows = splitLines(data.rows ?? '').map((l) => l.split('|').map((c) => c.trim()));
      if (rows.length === 0) return null;
      const [head, ...body] = rows;
      return (
        <figure className="space-y-2">
          <Title text={data.title ?? ''} />
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full border-collapse text-sm">
              <thead><tr className="bg-muted/70">{head.map((c, i) => <th key={i} scope="col" className="border-b border-border px-3 py-2 text-left font-semibold text-foreground">{c}</th>)}</tr></thead>
              <tbody>{body.map((row, ri) => (
                <tr key={ri} className="border-b border-border/60 last:border-0">
                  {row.map((c, ci) => <td key={ci} className="px-3 py-2 align-top text-foreground/90">{c}</td>)}
                </tr>))}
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
        return <ol className="list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed text-foreground/90">{items.map((it) => <li key={it}>{it}</li>)}</ol>;
      }
      if (data.style === 'check') {
        return <ul className="space-y-1.5 text-[15px] leading-relaxed text-foreground/90">{items.map((it) => <li key={it} className="flex gap-2"><span aria-hidden className="mt-0.5 text-primary">✓</span><span>{it}</span></li>)}</ul>;
      }
      return <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-foreground/90">{items.map((it) => <li key={it}>{it}</li>)}</ul>;
    }
    case 'CTA':
      return (
        <section className="rounded-md border border-border bg-muted/50 px-5 py-5">
          <Title text={data.title ?? ''} />
          {(data.text ?? '').trim().length > 0 ? <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{data.text}</p> : null}
          <div className="mt-4"><LinkButton href={data.href ?? ''} label={data.label ?? ''} primary /></div>
        </section>
      );
    case 'CARD':
      return (
        <article className="flex h-full flex-col rounded-md border border-border bg-card px-5 py-4">
          <Title text={data.title ?? ''} />
          {(data.text ?? '').trim().length > 0 ? <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">{data.text}</p> : null}
          <div className="mt-4"><LinkButton href={data.href ?? ''} label={data.label ?? ''} /></div>
        </article>
      );
    case 'ACCORDION': {
      const items = splitLines(data.items ?? '').map(splitPair).filter(([q]) => q.length > 0);
      if (items.length === 0) return null;
      return (
        <div className="divide-y divide-border rounded-md border border-border">
          {items.map(([q, a]) => (
            <details key={q} className="group px-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                {q}<span aria-hidden className="text-muted-foreground transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="pb-4 text-sm leading-relaxed text-muted-foreground">{a}</p>
            </details>
          ))}
        </div>
      );
    }
    case 'TABS': {
      const items = splitLines(data.items ?? '').map(splitPair).filter(([t]) => t.length > 0);
      if (items.length === 0) return null;
      return (
        <div className="rounded-md border border-border">
          <div role="tablist" aria-label="탭" className="flex flex-wrap gap-1 border-b border-border bg-muted/50 px-2 pt-2">
            {items.map(([t], i) => (
              <a key={t} role="tab" aria-selected={i === 0} href={`#tab-${encodeURIComponent(t)}`}
                className="rounded-t-md border border-b-0 border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground">{t}</a>
            ))}
          </div>
          <div className="space-y-4 px-4 py-4">
            {items.map(([t, body]) => (
              <section key={t} id={`tab-${encodeURIComponent(t)}`}>
                <h4 className="text-sm font-semibold text-foreground">{t}</h4>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{body}</p>
              </section>
            ))}
          </div>
        </div>
      );
    }
    case 'DIVIDER':
      return (
        <div className="flex items-center gap-3" role="separator" aria-label={data.label || undefined}>
          <span className="h-px flex-1 bg-border" />
          {(data.label ?? '').trim().length > 0 ? <span className="text-xs font-medium tracking-wide text-muted-foreground">{data.label}</span> : null}
          <span className="h-px flex-1 bg-border" />
        </div>
      );
    case 'CODE':
      if ((data.code ?? '').trim().length === 0) return null;
      return (
        <figure className="overflow-hidden rounded-md border border-border">
          {(data.language ?? '').trim().length > 0 ? <figcaption className="border-b border-border bg-muted/60 px-3 py-1.5 font-mono text-xs text-muted-foreground">{data.language}</figcaption> : null}
          <pre className="overflow-x-auto bg-[#141a26] px-4 py-3 text-[13px] leading-relaxed text-slate-100"><code>{data.code}</code></pre>
        </figure>
      );
    case 'FILE_DOWNLOAD': {
      const safe = safeHref(data.href ?? '');
      if (safe == null) return null;
      return (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">{data.label || '파일 다운로드'}</p>
            {(data.description ?? '').trim().length > 0 ? <p className="mt-0.5 text-xs text-muted-foreground">{data.description}</p> : null}
          </div>
          <a href={safe} download className="inline-flex h-9 shrink-0 items-center rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground hover:bg-muted">다운로드</a>
        </div>
      );
    }
    case 'BANNER': {
      const toneByKind: Readonly<Record<string, string>> = {
        warning: 'border-amber-300 bg-amber-50 text-amber-950',
        notice: 'border-primary/40 bg-primary/5 text-foreground',
      };
      const tone = toneByKind[data.tone ?? ''] ?? 'border-border bg-muted/50 text-foreground';
      return (
        <section className={`rounded-md border px-5 py-4 ${tone}`}>
          <Title text={data.title ?? ''} />
          {(data.text ?? '').trim().length > 0 ? <p className="mt-1 text-sm leading-relaxed opacity-90">{data.text}</p> : null}
          <div className="mt-3"><LinkButton href={data.href ?? ''} label={data.label ?? ''} /></div>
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
    return <SimpleBlockContent type={type} data={parseSimpleBlockData(type, data)} />;
  };
}

export function createSimpleBlockServerView(type: string) {
  getSimpleBlockDefinition(type);
  return function SimpleBlockServerView({ block }: ContentBlockViewProps) {
    return <SimpleBlockContent type={type} data={parseSimpleBlockData(type, block.data)} />;
  };
}
