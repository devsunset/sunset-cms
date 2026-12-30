import type { ReactNode } from 'react';

import { cn } from '@sunset/ui';

export function RequiredMark({ children = '필수' }: Readonly<{ children?: ReactNode }>) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold',
        'bg-rose-100 text-rose-700 ring-1 ring-rose-200',
      )}
    >
      {children}
    </span>
  );
}

export function FieldErrorText({ children }: Readonly<{ children: ReactNode }>) {
  return <p className="text-xs font-medium text-rose-600">{children}</p>;
}
