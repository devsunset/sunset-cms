'use client';

import { cn } from '@sunset/ui';

type TableCellTextProps = Readonly<{
  /** 표시할 값. null/undefined/빈 문자열이면 emptyLabel */
  value: string | number | boolean | null | undefined;
  /** 짧은 코드·ID 등 */
  mono?: boolean;
  /** 비었을 때 표시 (기본 —) */
  emptyLabel?: string;
  /** 빈 값일 때 가로 정렬 (기본 가운데 — 그리드 텍스트 컬럼은 left 권장) */
  emptyAlign?: 'left' | 'center';
  className?: string;
  /** 툴팁 문구. 주지 않으면 값 전체를 보여준다. 상태 설명 등에 쓴다. */
  title?: string;
}>;

/**
 * 시스템 그리드 공통: 한 줄 말줄임, 컬럼 넓이 늘리면 더 보임. 전체는 `title` 툴팁.
 */
export function TableCellText({
  value,
  mono,
  emptyLabel = '—',
  emptyAlign = 'center',
  className,
  title,
}: TableCellTextProps) {
  const emptyAlignClass = emptyAlign === 'left' ? 'text-left' : 'text-center';
  if (value === null || value === undefined) {
    return (
      <span className={cn('block w-full text-slate-500', emptyAlignClass)}>
        {emptyLabel}
      </span>
    );
  }
  const s = typeof value === 'string' ? value.trim() : String(value);
  if (s.length === 0) {
    return (
      <span className={cn('block w-full text-slate-500', emptyAlignClass)}>
        {emptyLabel}
      </span>
    );
  }
  return (
    <span
      className={cn(
        'block min-w-0 max-w-full truncate text-inherit',
        mono && 'font-mono text-[11px]',
        className,
      )}
      title={title ?? s}
    >
      {s}
    </span>
  );
}
