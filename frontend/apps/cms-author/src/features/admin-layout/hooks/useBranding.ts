'use client';

import { useEffect, useState } from 'react';

export type AdminBranding = Readonly<{
  siteName: string;
  primaryColor: string | null;
  logoUrl: string | null;
  faviconUrl: string | null;
}>;

const DEFAULT_BRANDING: AdminBranding = {
  siteName: 'SUNSET CMS',
  primaryColor: null,
  logoUrl: null,
  faviconUrl: null,
};

/**
 * 관리자 셸 브랜딩. 브랜딩 메뉴에서 저장한 이름·로고·파비콘·대표 색을
 * 사이드바와 브라우저 탭에 반영한다. 조회에 실패하면 기본값을 쓴다.
 */
export function useBranding(): AdminBranding {
  const [branding, setBranding] = useState<AdminBranding>(DEFAULT_BRANDING);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/admin/site/branding', { cache: 'no-store' });
        if (!res.ok) return;
        const body = (await res.json().catch(() => null)) as {
          success?: boolean;
          data?: {
            siteName?: string | null;
            primaryColor?: string | null;
            logoUrl?: string | null;
            faviconUrl?: string | null;
          } | null;
        } | null;
        if (cancelled || body?.success !== true || body.data == null) return;
        const next: AdminBranding = {
          siteName:
            body.data.siteName == null || body.data.siteName.trim() === ''
              ? DEFAULT_BRANDING.siteName
              : body.data.siteName.trim(),
          primaryColor: body.data.primaryColor ?? null,
          logoUrl: body.data.logoUrl ?? null,
          faviconUrl: body.data.faviconUrl ?? null,
        };
        setBranding(next);
        document.title = `${next.siteName} 관리자`;
        if (next.faviconUrl != null) {
          const link =
            document.querySelector<HTMLLinkElement>('link[rel="icon"]') ??
            document.createElement('link');
          link.rel = 'icon';
          link.href = next.faviconUrl;
          document.head.appendChild(link);
        }
      } catch {
        // 브랜딩 조회 실패가 관리자 셸을 막으면 안 된다.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return branding;
}
