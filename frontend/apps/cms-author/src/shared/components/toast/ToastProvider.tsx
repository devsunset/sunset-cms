'use client';

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';

export type ToastVariant = 'success' | 'warning' | 'destructive';

export type ToastInput = Readonly<{
  title: string;
  description?: string;
  variant?: ToastVariant;
  durationMs?: number;
}>;

export type ToastItem = Readonly<
  ToastInput & {
    id: string;
    createdAtMs: number;
  }
>;

type ToastContextValue = Readonly<{
  toasts: readonly ToastItem[];
  push: (input: ToastInput) => void;
  dismiss: (id: string) => void;
  clear: () => void;
}>;

const ToastContext = createContext<ToastContextValue | null>(null);

function uid() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function ToastProvider({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [toasts, setToasts] = useState<readonly ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clear = useCallback(() => {
    setToasts([]);
  }, []);

  const push = useCallback(
    (input: ToastInput) => {
      const id = uid();
      const now = Date.now();
      const item: ToastItem = {
        id,
        createdAtMs: now,
        variant: input.variant ?? 'success',
        durationMs: input.durationMs ?? 3500,
        title: input.title,
        description: input.description,
      };
      setToasts((prev) => {
        // Global throttle for error toasts: keep only one active destructive toast.
        if (item.variant === 'destructive' && prev.some((t) => t.variant === 'destructive')) {
          return prev;
        }
        return [item, ...prev].slice(0, 5);
      });

      const duration = item.durationMs ?? 0;
      if (duration > 0) {
        globalThis.setTimeout(() => dismiss(id), duration);
      }
    },
    [dismiss],
  );

  const value = useMemo<ToastContextValue>(
    () => ({ toasts, push, dismiss, clear }),
    [toasts, push, dismiss, clear],
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}

