import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '../../lib/utils';

/**
 * 상태 표시용 배지. 영문 코드 대신 한국어 라벨을 넣어 쓴다.
 * 상태 뜻이 자명하지 않으면 `title`에 설명을 넣어 마우스 오버·스크린리더로 읽히게 한다.
 * `dot`을 켜면 라벨 앞에 상태 색 점이 붙어 목록에서 빠르게 훑을 수 있다.
 */
const badgeVariants = cva(
  'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-px text-[11px] font-semibold leading-5',
  {
    variants: {
      variant: {
        default:
          'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200',
        primary:
          'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200',
        success:
          'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-200',
        warning:
          'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200',
        danger:
          'border-red-300 bg-red-50 text-red-800 dark:border-red-700 dark:bg-red-950 dark:text-red-200',
        muted:
          'border-border bg-card text-muted-foreground',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

const dotVariants = cva('h-1.5 w-1.5 shrink-0 rounded-full', {
  variants: {
    variant: {
      default: 'bg-slate-400',
      primary: 'bg-foreground',
      success: 'bg-emerald-500',
      warning: 'bg-amber-500',
      danger: 'bg-red-500',
      muted: 'bg-slate-300',
    },
  },
  defaultVariants: { variant: 'default' },
});

export interface BadgeProps
  extends
    React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  /** 라벨 앞 상태 점 표시 */
  dot?: boolean;
}

function Badge({
  className,
  variant,
  dot = false,
  children,
  ...props
}: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot ? <span className={dotVariants({ variant })} aria-hidden /> : null}
      {children}
    </span>
  );
}

export { Badge, badgeVariants };
