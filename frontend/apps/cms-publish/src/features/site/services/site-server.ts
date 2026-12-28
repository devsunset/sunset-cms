import { getPublishApiOrigin } from '../../../shared/server/publish-api-origin';
import type { PublicBanner } from '../types/Site';

/**
 * 배너·팝업 조회는 부가 요소다. API가 실패해도 화면이 깨지지 않게 빈 목록으로 돌린다.
 * 배너는 서버에서, 팝업은 경로·채널이 클라이언트에서 정해져 BFF(/api/site/popups)를 거친다.
 */
export async function getPublicBanners(placement: string): Promise<PublicBanner[]> {
  try {
    const res = await fetch(
      `${getPublishApiOrigin()}/api/site/banners?placement=${encodeURIComponent(placement)}`,
      { next: { revalidate: 60 } },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as { success?: boolean; data?: PublicBanner[] };
    return json.success && Array.isArray(json.data) ? json.data : [];
  } catch {
    return [];
  }
}
