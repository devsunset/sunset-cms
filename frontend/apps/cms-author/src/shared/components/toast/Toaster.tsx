'use client';

import { CircleCheck, Info, TriangleAlert, X } from 'lucide-react';

import { useToast } from './ToastProvider';

/**
 * 토스트: 우하단 카드. 성공/경고/오류는 아이콘과 왼쪽 액센트로 구분한다
 * (예전에는 세 종류가 같은 모양이라 오류를 성공으로 오인할 수 있었다).
 */
function variantMeta(variant: string) {
  switch (variant) {
    case 'destructive':
      return {
        Icon: TriangleAlert,
        accent: 'bg-destructive',
        icon: 'text-destructive',
      };
    case 'warning':
      return {
        Icon: TriangleAlert,
        accent: 'bg-amber-600',
        icon: 'text-amber-700 dark:text-amber-500',
      };
    case 'success':
      return {
        Icon: CircleCheck,
        accent: 'bg-emerald-600',
        icon: 'text-emerald-700 dark:text-emerald-500',
      };
    default:
      return {
        Icon: Info,
        accent: 'bg-muted-foreground',
        icon: 'text-muted-foreground',
      };
  }
}

export function Toaster() {
  const { toasts, dismiss } = useToast();

  return (
    <div
      aria-live="polite"
      aria-relevant="additions removals"
      className="fixed right-4 bottom-4 z-[140] flex w-[min(22.5rem,calc(100vw-2rem))] flex-col gap-2"
    >
      {toasts.map((t) => {
        const meta = variantMeta(t.variant ?? 'success');
        const Icon = meta.Icon;
        return (
          <output
            key={t.id}
            className="border-border bg-popover text-popover-foreground relative overflow-hidden rounded-md border py-3 pr-3 pl-4 shadow-lg"
          >
            <span
              aria-hidden
              className={`absolute inset-y-0 left-0 w-[3px] ${meta.accent}`}
            />
            <div className="flex items-start gap-2.5">
              <Icon
                className={`mt-px h-4 w-4 shrink-0 ${meta.icon}`}
                aria-hidden
              />
              <div className="min-w-0 flex-1">
                <p
                  className="text-[13px] leading-snug font-semibold"
                  title={t.title}
                >
                  {t.title}
                </p>
                {t.description ? (
                  <p
                    className="text-muted-foreground mt-0.5 line-clamp-3 text-[13px] leading-relaxed"
                    title={t.description}
                  >
                    {t.description}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="text-muted-foreground hover:bg-accent hover:text-foreground inline-flex h-6 w-6 shrink-0 items-center justify-center rounded transition-colors"
                aria-label="알림 닫기"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </div>
          </output>
        );
      })}
    </div>
  );
}
