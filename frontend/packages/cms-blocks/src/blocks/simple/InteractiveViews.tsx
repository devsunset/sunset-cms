'use client';

import { useId, useRef, useState } from 'react';

import type { BlockRootProps } from '../../manifest';
import { blockRootAttrs } from '../../publish/block-root';

/**
 * 공개·미리보기에서 실제로 동작하는 탭.
 * 선택한 탭의 패널만 보이고, 방향키·Home·End로 이동할 수 있다.
 */
export function TabsBlockView({
  items,
  rootProps,
}: Readonly<{
  items: readonly (readonly [string, string])[];
  rootProps?: BlockRootProps;
}>) {
  const baseId = useId().replaceAll(':', '');
  const [selected, setSelected] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const active = Math.min(selected, items.length - 1);

  const selectAndFocus = (index: number) => {
    const next = (index + items.length) % items.length;
    setSelected(next);
    tabRefs.current.at(next)?.focus();
  };

  return (
    <div {...blockRootAttrs(rootProps, '')}>
      <div
        role="tablist"
        aria-label="탭"
        className="border-border flex flex-wrap gap-x-6 border-b"
      >
        {items.map(([title], i) => (
          <button
            key={`${title}-${i}`}
            ref={(el) => {
              tabRefs.current.splice(i, 1, el);
            }}
            type="button"
            role="tab"
            id={`${baseId}-tab-${i}`}
            aria-selected={i === active}
            aria-controls={`${baseId}-panel-${i}`}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setSelected(i)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') {
                e.preventDefault();
                selectAndFocus(active + 1);
              } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                selectAndFocus(active - 1);
              } else if (e.key === 'Home') {
                e.preventDefault();
                selectAndFocus(0);
              } else if (e.key === 'End') {
                e.preventDefault();
                selectAndFocus(items.length - 1);
              }
            }}
            className={
              i === active
                ? 'text-foreground -mb-px inline-flex min-h-11 items-center border-b-2 border-[hsl(var(--sunset-amber))] text-[15px] font-semibold'
                : 'text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center text-[15px] transition-colors'
            }
          >
            {title}
          </button>
        ))}
      </div>
      {items.map(([title, body], i) => (
        <section
          key={`${title}-${i}`}
          role="tabpanel"
          id={`${baseId}-panel-${i}`}
          aria-labelledby={`${baseId}-tab-${i}`}
          hidden={i !== active}
          className="py-6"
        >
          <h4 className="text-foreground text-base font-semibold tracking-tight">
            {title}
          </h4>
          <p className="text-muted-foreground mt-1.5 text-[15px] leading-relaxed">
            {body}
          </p>
        </section>
      ))}
    </div>
  );
}

/** 코드 블록 복사 버튼. 복사 후 잠시 "복사됨"으로 바뀐다. */
export function CodeCopyButton({ code }: Readonly<{ code: string }>) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="shrink-0 rounded-full border border-white/20 px-3 py-1 text-xs font-medium text-white/70 transition-colors hover:border-white/50 hover:text-white"
      onClick={() => {
        void (async () => {
          try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            globalThis.setTimeout(() => setCopied(false), 2000);
          } catch {
            setCopied(false);
          }
        })();
      }}
    >
      {copied ? '복사됨' : '복사'}
    </button>
  );
}
