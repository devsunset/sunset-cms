'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { getSession, signIn } from 'next-auth/react';

/** OIDC 콜백 후 일회용 티켓을 세션으로 교환하는 로그인 완료 화면. */
export function SsoCallbackPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const ticket = searchParams.get('ticket');
    if (!ticket) {
      setError('SSO 로그인 티켓이 없습니다. 로그인 화면에서 다시 시도하세요.');
      return;
    }
    void (async () => {
      const result = await signIn('credentials', {
        userId: '',
        password: '',
        ssoTicket: ticket,
        redirect: false,
        callbackUrl: '/admin',
      });
      if (result?.error) {
        setError('SSO 로그인에 실패했습니다. 티켓이 만료됐을 수 있으니 다시 로그인하세요.');
        return;
      }
      const session = await getSession();
      if (session?.user?.mustChangePassword === true) {
        router.replace('/login/change-password');
        return;
      }
      router.replace('/admin');
      router.refresh();
    })();
  }, [router, searchParams]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      {error ? (
        <>
          <p role="alert" className="max-w-md text-sm text-destructive">{error}</p>
          <Link href="/login" className="text-sm font-medium text-foreground underline underline-offset-4">
            로그인 화면으로 돌아가기
          </Link>
        </>
      ) : (
        <p role="status" className="text-sm text-muted-foreground">
          SSO 로그인을 완료하는 중입니다…
        </p>
      )}
    </div>
  );
}
