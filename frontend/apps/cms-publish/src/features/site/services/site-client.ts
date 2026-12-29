import type { PublicPopup } from '../types/site';

/** 팝업은 경로·채널이 클라이언트에서 정해져 BFF(/api/site/popups)를 거친다. */
export async function fetchPublicPopups(
  channel: 'WEB' | 'MOBILE',
  path: string,
): Promise<PublicPopup[]> {
  try {
    const res = await fetch(
      `/api/site/popups?channel=${channel}&path=${encodeURIComponent(path)}`,
      { cache: 'no-store' },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as { success?: boolean; data?: PublicPopup[] };
    return json.success && Array.isArray(json.data) ? json.data : [];
  } catch {
    return [];
  }
}
