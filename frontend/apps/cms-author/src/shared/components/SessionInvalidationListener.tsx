'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';

import { alertAction } from '@/shared/lib/confirm-action';

const SESSION_INVALIDATED_EVENT = 'sunset:session-invalidated';
const REASON_PARAM = 'sessionInvalidated';

/** /api/admin/* 401 등 — 원인이 중복 로그인만은 아님을 문구로 구분 */
const SESSION_END_ALERT =
  '세션이 만료되었거나 인증에 실패했습니다\n' +
  '확인을 누르면 로그인 화면으로 이동합니다.';

export function SessionInvalidationListener() {
  const router = useRouter();
  const busyRef = useRef(false);

  useEffect(() => {
    const handler = async () => {
      try {
        await alertAction(SESSION_END_ALERT);
        await signOut({ redirect: false });
        router.replace(`/login?${REASON_PARAM}=1`);
      } catch {
        // ignore
      } finally {
        busyRef.current = false;
      }
    };

    const onEvent = () => {
      if (busyRef.current) return;
      busyRef.current = true;
      void handler();
    };
    globalThis.window.addEventListener(SESSION_INVALIDATED_EVENT, onEvent);
    return () => globalThis.window.removeEventListener(SESSION_INVALIDATED_EVENT, onEvent);
  }, [router]);

  return null;
}
