'use client';

import { type ReactNode, useState } from 'react';
import type { Session } from 'next-auth';
import { SessionProvider } from 'next-auth/react';

import { ConfirmProvider } from '@/shared/components/ConfirmProvider';
import { GlobalFetchLoading } from '@/shared/components/GlobalFetchLoading';
import { SessionInvalidationListener } from '@/shared/components/SessionInvalidationListener';
import { Toaster } from '@/shared/components/toast/Toaster';
import { ToastProvider } from '@/shared/components/toast/ToastProvider';

import '@/shared/lib/global-fetch-install';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type ProvidersProps = Readonly<{
  children: ReactNode;
  session?: Session | null;
}>;

export function Providers({ children, session }: ProvidersProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // 관리자 화면: 작성·수정 직후 목록/상세가 바로 맞도록 캐시를 즉시 stale 처리
            staleTime: 0,
            refetchOnWindowFocus: true,
            refetchOnReconnect: true,
            retry: 1,
          },
        },
      }),
  );
  return (
    <SessionProvider
      session={session}
      refetchOnWindowFocus={false}
      refetchInterval={0}
      refetchWhenOffline={false}
    >
      <QueryClientProvider client={queryClient}>
        <GlobalFetchLoading />
        <ToastProvider>
          <ConfirmProvider>
            <SessionInvalidationListener />
            {/* pagehide 기반 자동 로그아웃은 두지 않는다: 탭 종료와 직접 URL 이동·
                주소창 이동을 구분할 수 없어, 정상적인 전체 페이지 이동에서도
                세션이 끊긴다. 세션 정리는 명시적 로그아웃과 만료(30분),
                중복 로그인 시 강제 로그인 흐름으로 처리한다. */}
            {children}
            <Toaster />
          </ConfirmProvider>
        </ToastProvider>
      </QueryClientProvider>
    </SessionProvider>
  );
}
