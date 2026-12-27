import Link from 'next/link';

import { buildPathPrefixContentHref } from '../../../lib/build-path-prefix-content-href';
import { formatPublicDate } from '../../../lib/format-public-date';
import { useMenu3NodeContentsModel } from '../hooks/use-menu3-node-contents-model';
import type { Menu3NodeContentsProps } from '../types/menu3.types';


export function Menu3NodeContentsScreen(props: Menu3NodeContentsProps) {
  const model = useMenu3NodeContentsModel(props);

  return (
    <section className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <header className="mb-4 border-b border-slate-200 pb-3">
        <h1 className="break-keep text-3xl font-extrabold tracking-tight text-slate-900">{model.title}</h1>
        <p className="mt-1 text-sm text-slate-500">하위 콘텐츠 {model.total}건</p>
      </header>
      {model.listError ? (
        <p className="rounded-md bg-destructive/10 py-2 text-center text-sm text-destructive">
          {model.listError}
        </p>
      ) : null}
      {model.hasContents ? (
        <ul className="space-y-3">
          {model.contents.map((item) => (
            <li key={item.id} className="rounded-lg border border-slate-200 bg-white p-4">
              <Link
                href={buildPathPrefixContentHref(props.path, item.slug)}
                className="text-base font-medium text-slate-900 hover:text-primary"
              >
                {item.title}
              </Link>
              <p className="mt-1 text-xs text-slate-500">{formatPublicDate(item.createdAt)}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-12 text-center text-muted-foreground">하위 콘텐츠가 없습니다.</p>
      )}
    </section>
  );
}
