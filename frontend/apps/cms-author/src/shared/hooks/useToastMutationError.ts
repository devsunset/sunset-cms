'use client';

import { useEffect, useRef } from 'react';

import { useToast } from '@/shared/components/toast/ToastProvider';
import { fmtUnknownError } from '@/shared/lib/fmt-unknown-error';

/**
 * `useMutation`의 `isError` / `error`를 destructive toast로 표시한다.
 * 성공 후 재시도 전까지 동일 메시지 중복을 줄인다.
 */
export function useToastMutationError(
  isError: boolean,
  error: unknown,
  options: Readonly<{ title: string }>,
): void {
  const { push } = useToast();
  const lastKey = useRef<string | null>(null);

  useEffect(() => {
    if (!isError || error == null) {
      lastKey.current = null;
      return;
    }
    const msg = error instanceof Error ? error.message : fmtUnknownError(error);
    if (lastKey.current === msg) {
      return;
    }
    lastKey.current = msg;
    push({ title: options.title, description: msg, variant: 'destructive' });
  }, [isError, error, options.title, push]);
}
