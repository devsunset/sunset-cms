import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import Script from 'next/script';

import { auth } from '@/auth';
import { THEME_INIT_SCRIPT } from '@/shared/lib/theme';

import { Providers } from './providers';

import '../styles/globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'SUNSET CMS',
  description: 'SUNSET CMS 관리자',
  icons: {
    icon: '/icon.svg',
  },
};

type RootLayoutProps = Readonly<{
  children: ReactNode;
}>;

export default async function RootLayout({ children }: RootLayoutProps) {
  const session = await auth();
  return (
    <html lang="ko" suppressHydrationWarning>
      <body className={inter.className}>
        {/* 다크 모드 초기 깜빡임 방지: 본문 렌더 전에 저장된 테마 클래스를 적용한다. */}
        <Script id="cms-theme-init" strategy="beforeInteractive">
          {THEME_INIT_SCRIPT}
        </Script>
        <Providers session={session}>{children}</Providers>
      </body>
    </html>
  );
}
