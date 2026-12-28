import Link from 'next/link';

import { buildPathPrefixContentHref } from '../../../lib/build-path-prefix-content-href';
import { formatPublicDate } from '../../../lib/format-public-date';
import { useMenu3NodeContentsModel } from '../hooks/use-menu3-node-contents-model';
import type { Menu3NodeContentsProps } from '../types/menu3.types';


export function Menu3NodeContentsScreen(props: Menu3NodeContentsProps) {
  const model = useMenu3NodeContentsModel(props);

  return (
    <section className="mx-auto w-full max-w-4xl">
      <header className="mb-6 border-b-2 border-primary/60 pb-4">
        <h1 className="break-keep text-3xl font-extrabold tracking-tight text-foreground">{model.title}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">게시된 콘텐츠 {model.total}건</p>
      </header>
      {model.listError ? (
        <p className="rounded-md bg-destructive/10 py-2 text-center text-sm text-destructive">
          {model.listError}
        </p>
      ) : null}
      {model.hasContents ? (
        <ul className="space-y-3">
          {model.contents.map((item) => (
            <li
              key={item.id}
              className="group rounded-xl border border-border bg-card text-card-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
            >
              <Link
                href={buildPathPrefixContentHref(props.path, item.slug)}
                className="flex items-center justify-between gap-4 p-5"
              >
                <span className="min-w-0">
                  <span className="block break-keep text-base font-semibold group-hover:text-primary">
                    {item.title}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {formatPublicDate(item.createdAt)}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="shrink-0 text-lg text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                >
                  &rarr;
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-border py-12 text-center text-muted-foreground">
          아직 게시된 콘텐츠가 없습니다.
        </p>
      )}
    </section>
  );
}
