import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import Script from 'next/script';

import { auth } from '@/auth';
import { THEME_INIT_SCRIPT } from '@/shared/lib/theme';

import { Providers } from './providers';

import '../styles/globals.css';

export const metadata: Metadata = {
  title: { default: 'SUNSET CMS Author', template: '%s | SUNSET CMS Author' },
  description: 'SUNSET CMS 관리자',
  icons: {
    icon: '/icon.svg',
    shortcut: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
};

type RootLayoutProps = Readonly<{
  children: ReactNode;
}>;

export default async function RootLayout({ children }: RootLayoutProps) {
  const session = await auth();
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        {/* 공개 사이트와 같은 Pretendard Variable. CDN에 닿지 않으면 시스템 폰트로 폴백한다. */}
        <link
          rel="preconnect"
          href="https://cdn.jsdelivr.net"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body>
        {/* 다크 모드 초기 깜빡임 방지: 본문 렌더 전에 저장된 테마 클래스를 적용한다. */}
        <Script id="cms-theme-init" strategy="beforeInteractive">
          {THEME_INIT_SCRIPT}
        </Script>
        <Providers session={session}>{children}</Providers>
      </body>
    </html>
  );
}
