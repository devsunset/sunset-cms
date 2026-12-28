'use client';

import { useToast } from './ToastProvider';

function stylesByVariant(variant: string) {
  switch (variant) {
    case 'success':
      return 'border-emerald-300/90 bg-emerald-50/95 text-emerald-900 ring-1 ring-emerald-200/80';
    case 'warning':
      return 'border-amber-300/90 bg-amber-50/95 text-amber-900 ring-1 ring-amber-200/80';
    case 'destructive':
      return 'border-rose-300/90 bg-rose-50/95 text-rose-900 ring-1 ring-rose-200/80';
    default:
      // variant 누락/오용 시에도 "성공(연두)" 기본 스타일로 맞춘다.
      return 'border-emerald-300/90 bg-emerald-50/95 text-emerald-900 ring-1 ring-emerald-200/80';
  }
}

export function Toaster() {
  const { toasts, dismiss } = useToast();

  return (
    <div
      aria-live="polite"
      aria-relevant="additions removals"
      className="fixed bottom-24 left-1/2 z-[140] flex w-[560px] max-w-[calc(100vw-1.25rem)] -translate-x-1/2 flex-col gap-3"
    >
      {toasts.map((t) => (
        <output
          key={t.id}
          className={`rounded-md border px-4 py-3 shadow-sm ${stylesByVariant(
            t.variant ?? 'success',
          )}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold" title={t.title}>{t.title}</p>
              {t.description && (
                <p
                  className="mt-1 line-clamp-3 text-[15px] leading-relaxed opacity-95"
                  title={t.description}
                >
                  {t.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="shrink-0 whitespace-nowrap rounded px-2 py-1 text-xs opacity-70 hover:opacity-100"
              aria-label="알림 닫기"
            >
              닫기
            </button>
          </div>
        </output>
      ))}
    </div>
  );
}
