'use client';

import { useCallback, useState } from 'react';

import { cn } from '@sunset/ui';

type TruncateExpandCellProps = Readonly<{
  /** 표시할 문자열. 비어 있으면 — */
  text: string | null | undefined;
  /** monospace 등 추가 클래스 */
  className?: string;
  /** 짧은 코드용 등 고정폭 */
  mono?: boolean;
}>;

/**
 * 그리드 셀: 기본 한 줄 말줄임(행 높이 고정), 클릭 시 전체 표시(같은 셀에서 펼침).
 */
export function TruncateExpandCell({ text, className, mono }: TruncateExpandCellProps) {
  const raw = text?.trim() ?? '';
  const display = raw.length > 0 ? raw : '—';
  const isEmpty = raw.length === 0;

  const [expanded, setExpanded] = useState(false);

  const toggle = useCallback(() => {
    if (!isEmpty) {
      setExpanded((v) => !v);
    }
  }, [isEmpty]);

  if (isEmpty) {
    return <span className="block w-full text-center text-slate-500">—</span>;
  }

  const collapsedLineCls = 'truncate overflow-hidden text-ellipsis whitespace-nowrap';
  const expandedBlockCls = 'max-h-48 overflow-y-auto break-words whitespace-pre-wrap leading-snug';
  const monoCls = mono ? 'font-mono text-xs' : '';

  return (
    <div className="min-w-0 max-w-full">
      <button
        type="button"
        className={cn(
          'block w-full min-w-0 rounded px-0.5 text-left text-inherit',
          'hover:bg-slate-100/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/30',
          expanded ? expandedBlockCls : collapsedLineCls,
          monoCls,
          className,
        )}
        aria-expanded={expanded}
        title={expanded ? undefined : display}
        onClick={toggle}
      >
        {display}
      </button>
    </div>
  );
}
