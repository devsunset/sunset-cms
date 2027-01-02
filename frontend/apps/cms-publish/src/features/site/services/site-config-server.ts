import { getPublishApiOrigin } from '../../../shared/server/publish-api-origin';
import type { PublicSiteConfig } from '../lib/site-config';

/**
 * 공개 사이트 설정(브랜딩·토글·동의) 서버 조회.
 *
 * 관리자 저장 후 최대 5초 안에 반영되도록 짧게 캐시한다. API가 없거나
 * 실패하면 null을 돌려 환경변수·기본값으로 렌더한다.
 */
export async function getSiteConfig(): Promise<PublicSiteConfig | null> {
  try {
    const res = await fetch(`${getPublishApiOrigin()}/api/site/config`, {
      next: { revalidate: 5, tags: ['cms-site-config'] },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      success?: boolean;
      data?: PublicSiteConfig;
    };
    return json.success && json.data != null ? json.data : null;
  } catch {
    return null;
  }
}

export type PublicPrivacyPolicy = Readonly<{
  version: number;
  title: string;
  body: string;
  effectiveAt: string | null;
  updatedAt: string | null;
}>;

/** 공개 처리방침 조회. 비공개·없음이면 null(페이지는 404). */
export async function getPrivacyPolicy(): Promise<PublicPrivacyPolicy | null> {
  try {
    const res = await fetch(`${getPublishApiOrigin()}/api/site/privacy-policy`, {
      next: { revalidate: 5, tags: ['cms-site-config'] },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      success?: boolean;
      data?: PublicPrivacyPolicy;
    };
    return json.success && json.data != null ? json.data : null;
  } catch {
    return null;
  }
}
