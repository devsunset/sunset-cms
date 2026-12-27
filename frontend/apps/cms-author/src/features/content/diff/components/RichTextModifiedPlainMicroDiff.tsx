'use client';

import { type ReactNode,useMemo } from 'react';
import DiffMatchPatch from 'diff-match-patch';

const DIFF_DELETE = -1;
const DIFF_INSERT = 1;
const DIFF_EQUAL = 0;

type DiffTuple = readonly [number, string];

/** sanitize된 HTML에서 평문 추출 (브라우저: DOM, 그 외: 태그 제거 근사). */
export function htmlToPlainTextFromSanitized(sanitizedHtml: string): string {
  const trimmed = sanitizedHtml.trim();
  if (trimmed.length === 0) {
    return '';
  }
  if (globalThis.document === undefined) {
    return trimmed.replaceAll(/<[^>]*>/g, ' ').replaceAll(/\s+/g, ' ').trim();
  }
  const doc = globalThis.document.implementation.createHTMLDocument('');
  doc.body.innerHTML = trimmed;
  return doc.body.textContent ?? '';
}

function computeSemanticDiffs(plainBefore: string, plainAfter: string): DiffTuple[] {
  const dmp = new DiffMatchPatch();
  dmp.Diff_Timeout = 0;
  const raw = dmp.diff_main(plainBefore, plainAfter);
  dmp.diff_cleanupSemantic(raw);
  return raw as DiffTuple[];
}

function renderLiveSide(diffs: DiffTuple[]): ReactNode[] {
  const out: ReactNode[] = [];
  let i = 0;
  for (const [op, text] of diffs) {
    if (op === DIFF_EQUAL) {
      out.push(<span key={i}>{text}</span>);
    } else if (op === DIFF_DELETE) {
      out.push(
        <mark key={i} className="rounded-sm bg-rose-200/90 px-0.5 text-slate-900">
          {text}
        </mark>,
      );
    }
    i += 1;
  }
  return out;
}

function renderRevisionSide(diffs: DiffTuple[]): ReactNode[] {
  const out: ReactNode[] = [];
  let i = 0;
  for (const [op, text] of diffs) {
    if (op === DIFF_EQUAL) {
      out.push(<span key={i}>{text}</span>);
    } else if (op === DIFF_INSERT) {
      out.push(
        <mark key={i} className="rounded-sm bg-emerald-200/90 px-0.5 text-slate-900">
          {text}
        </mark>,
      );
    }
    i += 1;
  }
  return out;
}

type RichTextModifiedPlainMicroDiffProps = Readonly<{
  side: 'live' | 'revision';
  liveHtml: string;
  revHtml: string;
  sanitizeHtml: (html: string) => string;
  /** BlockRenderer가 그린 RICH_TEXT 뷰(미리보기와 동일) */
  renderedPreview: ReactNode;
}>;

/**
 * 수정된 RICH_TEXT: sanitize 후 평문을 diff-match-patch로 비교해 글자 단위 삽입/삭제를 표시한다.
 * 출력은 React 텍스트/mark만 사용(HTML 주입 없음). 평문이 같으면 micro 영역은 생략하고 미리보기만 둔다.
 */
export function RichTextModifiedPlainMicroDiff({
  side,
  liveHtml,
  revHtml,
  sanitizeHtml,
  renderedPreview,
}: RichTextModifiedPlainMicroDiffProps) {
  const safeLive = sanitizeHtml(liveHtml);
  const safeRev = sanitizeHtml(revHtml);
  const plainLive = useMemo(() => htmlToPlainTextFromSanitized(safeLive), [safeLive]);
  const plainRev = useMemo(() => htmlToPlainTextFromSanitized(safeRev), [safeRev]);

  const diffNodes = useMemo(() => {
    if (plainLive === plainRev) {
      return null;
    }
    const tuples = computeSemanticDiffs(plainLive, plainRev);
    if (side === 'live') {
      return renderLiveSide(tuples);
    }
    return renderRevisionSide(tuples);
  }, [plainLive, plainRev, side]);

  return (
    <div className="space-y-2">
      {diffNodes != null && (
        <div className="space-y-1">
          <p className="text-[11px] text-slate-500">
            글자 단위 비교(평문): 라이브 쪽은 삭제·변경분, 리비전 쪽은 추가·변경분을 강조합니다.
          </p>
          <div className="whitespace-pre-wrap break-words rounded-md border border-slate-200 bg-white/80 px-2 py-2 text-sm leading-relaxed text-slate-900">
            {diffNodes.length > 0 ? diffNodes : '—'}
          </div>
        </div>
      )}
      {diffNodes == null && (
        <p className="text-[11px] text-slate-500">평문 기준 차이 없음 — 서식/HTML만 다를 수 있습니다.</p>
      )}
      <div className="rounded-md border border-dashed border-slate-200 bg-slate-50/80 p-2">
        {renderedPreview}
      </div>
    </div>
  );
}
