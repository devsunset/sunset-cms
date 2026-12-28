import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '../../lib/utils';

/**
 * 상태 표시용 배지. 영문 코드 대신 한국어 라벨을 넣어 쓴다.
 * 상태 뜻이 자명하지 않으면 `title`에 설명을 넣어 마우스 오버·스크린리더로 읽히게 한다.
 * `dot`을 켜면 라벨 앞에 상태 색 점이 붙어 목록에서 빠르게 훑을 수 있다.
 */
const badgeVariants = cva(
  'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold leading-5 shadow-sm',
  {
    variants: {
      variant: {
        default: 'border-slate-200 bg-slate-100 text-slate-700',
        primary: 'border-blue-200 bg-blue-50 text-blue-700',
        success: 'border-emerald-200 bg-emerald-50 text-emerald-700',
        warning: 'border-amber-200 bg-amber-50 text-amber-800',
        danger: 'border-red-200 bg-red-50 text-red-700',
        muted: 'border-slate-200 bg-white text-slate-500',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

const dotVariants = cva('h-1.5 w-1.5 shrink-0 rounded-full', {
  variants: {
    variant: {
      default: 'bg-slate-400',
      primary: 'bg-blue-500',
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
