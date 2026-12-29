'use client';

import { type ReactNode, useMemo } from 'react';
import DiffMatchPatch from 'diff-match-patch';

const DIFF_DELETE = -1;
const DIFF_INSERT = 1;
const DIFF_EQUAL = 0;

type DiffTuple = readonly [number, string];

function stableStringify(value: unknown): string {
  const seen = new WeakSet<object>();
  const encode = (v: unknown): unknown => {
    if (v == null) return v;
    if (typeof v !== 'object') return v;
    if (v instanceof Date) return v.toISOString();
    if (Array.isArray(v)) return v.map(encode);
    const obj = v as Record<string, unknown>;
    if (seen.has(obj)) return '[Circular]';
    seen.add(obj);
    const sortedKeys = Object.keys(obj).sort((a, b) => a.localeCompare(b));
    return Object.fromEntries(
      sortedKeys.map((k) => [k, encode(Reflect.get(obj, k))] as const),
    );
  };
  return JSON.stringify(encode(value), null, 2) ?? '';
}

function computeDiffs(left: string, right: string): DiffTuple[] {
  const dmp = new DiffMatchPatch();
  dmp.Diff_Timeout = 0;
  const raw = dmp.diff_main(left, right);
  dmp.diff_cleanupSemantic(raw);
  return raw as DiffTuple[];
}

function renderLeft(diffs: DiffTuple[]): ReactNode[] {
  const out: ReactNode[] = [];
  let i = 0;
  for (const [op, text] of diffs) {
    if (op === DIFF_EQUAL) out.push(<span key={i}>{text}</span>);
    else if (op === DIFF_DELETE)
      out.push(
        <mark
          key={i}
          className="rounded-sm bg-rose-200/90 px-0.5 text-slate-900"
        >
          {text}
        </mark>,
      );
    i += 1;
  }
  return out;
}

function renderRight(diffs: DiffTuple[]): ReactNode[] {
  const out: ReactNode[] = [];
  let i = 0;
  for (const [op, text] of diffs) {
    if (op === DIFF_EQUAL) out.push(<span key={i}>{text}</span>);
    else if (op === DIFF_INSERT)
      out.push(
        <mark
          key={i}
          className="rounded-sm bg-emerald-200/90 px-0.5 text-slate-900"
        >
          {text}
        </mark>,
      );
    i += 1;
  }
  return out;
}

type MetadataJsonDiffProps = Readonly<{
  liveMetadata: unknown;
  revisionMetadata: unknown;
  /** 좌·우 제목. 리비전끼리 비교할 때처럼 발행본/작업본이 아닐 때 지정한다. */
  leftLabel?: string;
  rightLabel?: string;
}>;

export function MetadataJsonDiff({
  liveMetadata,
  revisionMetadata,
  leftLabel = '발행본 메타정보',
  rightLabel = '작업 리비전 메타정보',
}: MetadataJsonDiffProps) {
  const liveJson = useMemo(() => stableStringify(liveMetadata), [liveMetadata]);
  const revJson = useMemo(
    () => stableStringify(revisionMetadata),
    [revisionMetadata],
  );
  const diffs = useMemo(
    () => computeDiffs(liveJson, revJson),
    [liveJson, revJson],
  );

  const leftNodes = useMemo(() => renderLeft(diffs), [diffs]);
  const rightNodes = useMemo(() => renderRight(diffs), [diffs]);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="min-w-0 rounded-lg border border-slate-200 bg-slate-50/80 p-3">
        <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-600 uppercase">
          {leftLabel}
        </h3>
        <pre className="max-h-[min(72vh,44rem)] overflow-auto rounded-md border border-slate-200 bg-white p-2 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-slate-800">
          {leftNodes.length > 0 ? leftNodes : '—'}
        </pre>
      </section>
      <section className="min-w-0 rounded-lg border border-slate-200 bg-slate-50/80 p-3">
        <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-600 uppercase">
          {rightLabel}
        </h3>
        <pre className="max-h-[min(72vh,44rem)] overflow-auto rounded-md border border-slate-200 bg-white p-2 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-slate-800">
          {rightNodes.length > 0 ? rightNodes : '—'}
        </pre>
      </section>
    </div>
  );
}
