'use client';

import { type ReactNode, useState } from 'react';
import type { Session } from 'next-auth';
import { SessionProvider } from 'next-auth/react';

import { ConfirmProvider } from '@/shared/components/ConfirmProvider';
import { GlobalFetchLoading } from '@/shared/components/GlobalFetchLoading';
import { SessionInvalidationListener } from '@/shared/components/SessionInvalidationListener';
import { Toaster } from '@/shared/components/toast/Toaster';
import { ToastProvider } from '@/shared/components/toast/ToastProvider';
import { UnloadLogoutListener } from '@/shared/components/UnloadLogoutListener';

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
            <UnloadLogoutListener />
            {children}
            <Toaster />
          </ConfirmProvider>
        </ToastProvider>
      </QueryClientProvider>
    </SessionProvider>
  );
}
