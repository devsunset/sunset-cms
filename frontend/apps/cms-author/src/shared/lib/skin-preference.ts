import { type AdminSkin,applySkin, isAdminSkin } from '@/shared/lib/theme';

import { apiFetchJson } from '@sunset/api-common';

type SkinPreference = { skin: AdminSkin };

const PREFERENCES_PATH = '/api/admin/system/users/me/preferences';

/** 계정에 저장된 스킨을 읽는다. 실패하면 null(로컬 캐시 유지). */
export async function fetchSavedSkin(): Promise<AdminSkin | null> {
  try {
    const r = await apiFetchJson<SkinPreference>(PREFERENCES_PATH);
    if (r.success && isAdminSkin(r.data?.skin)) {
      return r.data.skin;
    }
  } catch {
    // 개인 설정 API 미응답 시에도 화면은 로컬 캐시 스킨으로 계속 동작한다.
  }
  return null;
}

/** 로그인 후 계정 저장 스킨을 전체 화면에 다시 적용한다(재로그인 유지). */
export async function applySavedSkin(): Promise<AdminSkin | null> {
  const skin = await fetchSavedSkin();
  if (skin != null) {
    applySkin(skin);
  }
  return skin;
}

/** 스킨을 계정에 저장한다. 실패 시 예외를 던져 호출부가 롤백하게 한다. */
export async function saveSkin(skin: AdminSkin): Promise<AdminSkin> {
  const r = await apiFetchJson<SkinPreference>(PREFERENCES_PATH, {
    method: 'PUT',
    body: JSON.stringify({ skin }),
  });
  if (!r.success || !isAdminSkin(r.data?.skin)) {
    throw new Error(r.message ?? '스킨을 저장하지 못했습니다.');
  }
  return r.data.skin;
}
