import Link from 'next/link';

import { buildPathPrefixContentHref } from '../../../lib/build-path-prefix-content-href';
import { formatPublicDate } from '../../../lib/format-public-date';
import { useMenu3NodeContentsModel } from '../hooks/use-menu3-node-contents-model';
import type { Menu3NodeContentsProps } from '../types/menu3.types';


export function Menu3NodeContentsScreen(props: Menu3NodeContentsProps) {
  const model = useMenu3NodeContentsModel(props);

  return (
    <section className="mx-auto w-full max-w-4xl">
      <header className="mb-4 border-b border-border pb-3">
        <h1 className="break-keep text-3xl font-extrabold tracking-tight text-foreground">{model.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">하위 콘텐츠 {model.total}건</p>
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
              className="group rounded-lg border border-border bg-card text-card-foreground transition-shadow hover:shadow-md"
            >
              <Link href={buildPathPrefixContentHref(props.path, item.slug)} className="block p-4">
                <span className="block text-base font-medium group-hover:text-primary">
                  {item.title}
                </span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {formatPublicDate(item.createdAt)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-12 text-center text-muted-foreground">하위 콘텐츠가 없습니다.</p>
      )}
    </section>
  );
}
