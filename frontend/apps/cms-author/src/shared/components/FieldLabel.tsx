'use client';

import type { ComponentProps, ReactNode } from 'react';

import { cn, Label } from '@sunset/ui';

const markerCellSm =
  'inline-flex w-3 shrink-0 justify-center self-start pt-0.5 text-sm font-semibold leading-none text-destructive';
const markerCellXs =
  'inline-flex w-3 shrink-0 justify-center self-start pt-0.5 text-xs font-semibold leading-none text-destructive';

/** 필수일 때 주황 `*`, 아닐 때도 동일 너비로 입력 열 정렬 유지 */
export function RequiredMarker({
  required = false,
  size = 'sm',
}: Readonly<{ required?: boolean; size?: 'sm' | 'xs' }>) {
  const cls = size === 'xs' ? markerCellXs : markerCellSm;
  return (
    <span className={cls} aria-hidden="true">
      {required ? (
        '*'
      ) : (
        <span className="invisible select-none" aria-hidden="true">
          *
        </span>
      )}
    </span>
  );
}

type FieldLabelProps = Readonly<
  ComponentProps<typeof Label> & {
    required?: boolean;
  }
>;

/** @sunset/ui `Label` + 필수 표시(2열 그리드에서 열 정렬 유지) */
export function FieldLabel({ required = false, children, className, ...props }: FieldLabelProps) {
  return (
    <Label {...props} className={cn('flex items-start gap-1.5', className)}>
      <RequiredMarker required={required} size="sm" />
      <span className="min-w-0 flex-1">{children}</span>
    </Label>
  );
}

/** `text-xs` 등 모달·그리드용 라벨 행 */
export function FormFieldLabel({
  required = false,
  children,
  className,
}: Readonly<{
  required?: boolean;
  children: ReactNode;
  className?: string;
}>) {
  return (
    <span className={cn('flex items-start gap-1.5 text-xs font-medium text-muted-foreground', className)}>
      <RequiredMarker required={required} size="xs" />
      <span className="min-w-0 flex-1">{children}</span>
    </span>
  );
}
