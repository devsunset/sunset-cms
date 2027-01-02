/**
 * 브랜딩(제품 명칭·로고·파비콘).
 *
 * 설치 옵션에서 선택한 환경변수 CMS_BRAND_NAME / CMS_BRAND_LOGO_URL /
 * CMS_BRAND_FAVICON_URL을 공개(publish) 화면의 헤더·푸터·제목·파비콘에
 * 적용한다. 비어 있으면 기본값(SUNSET CMS와 기본 마크)을 쓴다.
 * 관리자 브랜딩 메뉴에서 저장한 값이 있으면 그쪽이 우선한다(site-config).
 */
export type Branding = Readonly<{
  name: string;
  logoUrl: string | null;
  faviconUrl: string;
  /** 관리자 브랜딩 메뉴에서 정한 대표 색(#RRGGBB). 없으면 기본 테마 색. */
  primaryColor: string | null;
}>;

export const DEFAULT_BRAND_NAME = 'SUNSET CMS';
export const DEFAULT_FAVICON_URL = '/icon.svg';

function safeAssetUrl(raw: string | undefined | null): string | null {
  const value = raw?.trim() ?? '';
  if (value === '') return null;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:'
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

/** 환경변수에서 브랜딩을 읽는다. 잘못된 주소는 기본값으로 폴백한다. */
export function resolveBranding(
  env: Readonly<Record<string, string | undefined>> = process.env,
): Branding {
  const name = env.CMS_BRAND_NAME?.trim();
  return {
    name: name && name.length <= 80 ? name : DEFAULT_BRAND_NAME,
    logoUrl: safeAssetUrl(env.CMS_BRAND_LOGO_URL),
    faviconUrl: safeAssetUrl(env.CMS_BRAND_FAVICON_URL) ?? DEFAULT_FAVICON_URL,
    primaryColor: null,
  };
}
