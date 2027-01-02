import type { Branding } from './branding';

/**
 * 공개 사이트 설정(브랜딩·기능 토글·동의 배너).
 *
 * 관리자 화면에서 저장한 값이 설치 환경변수보다 우선한다. 설정 API가
 * 실패하면 null로 두고 환경변수·기본값과 "전부 켜짐"으로 폴백해 공개
 * 화면이 깨지지 않게 한다.
 */

export type SiteFeatureCode =
  | 'SEARCH'
  | 'BANNER'
  | 'POPUP'
  | 'SITEMAP'
  | 'EXTERNAL_API'
  | 'CONSENT_BANNER';

export type PublicSiteConfig = Readonly<{
  branding: Readonly<{
    siteName: string | null;
    primaryColor: string | null;
    hasLogo: boolean;
    hasFavicon: boolean;
    version: number;
  }>;
  features: Readonly<Record<string, boolean>>;
  consent: Readonly<{
    bannerEnabled: boolean;
    policyPublished: boolean;
    policyVersion: number;
    bannerMessage: string | null;
  }>;
}>;

/** 토글 상태. 설정이 없으면 켜진 것으로 본다(서버 게이트와 같은 규칙). */
export function featureEnabled(
  config: PublicSiteConfig | null,
  code: SiteFeatureCode,
): boolean {
  if (config == null) return true;
  return Reflect.get(config.features, code) !== false;
}

/**
 * 환경변수 브랜딩 위에 관리자 저장값을 얹는다.
 * 로고·파비콘은 BFF 프록시 경로로 서빙하고 버전 쿼리로 캐시를 깬다.
 */
export function mergeBranding(
  envBranding: Branding,
  config: PublicSiteConfig | null,
): Branding {
  if (config == null) return envBranding;
  const { branding } = config;
  const version = branding.version > 0 ? `?v=${branding.version}` : '';
  return {
    name:
      branding.siteName == null || branding.siteName.trim() === ''
        ? envBranding.name
        : branding.siteName.trim(),
    logoUrl: branding.hasLogo
      ? `/api/site/branding/logo${version}`
      : envBranding.logoUrl,
    faviconUrl: branding.hasFavicon
      ? `/api/site/branding/favicon${version}`
      : envBranding.faviconUrl,
    primaryColor: branding.primaryColor ?? envBranding.primaryColor,
  };
}
