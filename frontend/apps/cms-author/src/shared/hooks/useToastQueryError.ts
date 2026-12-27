'use client';

import { useEffect, useRef } from 'react';

import { useToast } from '@/shared/components/toast/ToastProvider';
import { isLikelyAuthReauthRequiredError } from '@/shared/lib/auth-reauth-error';
import { fmtUnknownError } from '@/shared/lib/fmt-unknown-error';

/**
 * TanStack Query 등에서 내려오는 `error`를 한 번만 destructive toast로 표시한다.
 * 동일 메시지가 연속으로 올 때는 중복 토스트를 막는다.
 * 인증/세션 만료류는 전역 세션 종료 플로우가 처리하므로 기본적으로 토스트하지 않는다.
 */
export function useToastQueryError(
  error: unknown,
  options: Readonly<{
    title: string;
    /** false면 토스트하지 않고 내부 상태만 초기화 */
    enabled?: boolean;
    /** true면 인증/세션 만료류에서도 destructive 토스트를 띄운다 (기본 false) */
    toastOnAuthErrors?: boolean;
  }>,
): void {
  const { push } = useToast();
  const enabled = options.enabled !== false;
  const toastOnAuthErrors = options.toastOnAuthErrors === true;
  const lastKey = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      lastKey.current = null;
      return;
    }
    if (error == null) {
      lastKey.current = null;
      return;
    }
    if (!toastOnAuthErrors && isLikelyAuthReauthRequiredError(error)) {
      lastKey.current = null;
      return;
    }
    const msg = fmtUnknownError(error);
    if (lastKey.current === msg) {
      return;
    }
    lastKey.current = msg;
    push({ title: options.title, description: msg, variant: 'destructive' });
  }, [error, enabled, options.title, push, toastOnAuthErrors]);
}
