/**
 * 관리자 스킨(테마) 유틸.
 *
 * 스킨 3종: light(라이트, 기본) · dark(다크) · sunset(선셋).
 * - dark는 `<html>`의 `dark` 클래스, sunset은 `data-skin="sunset"` 속성으로 적용되며
 *   globals.css / sunset-design.css 토큰이 전체 화면에 즉시 반영된다.
 * - 선택값은 localStorage에 캐시해 초기 깜빡임(FOUC)을 막고,
 *   계정별 저장값은 개인 설정 API(/users/me/preferences)가 정본이다.
 *   로그인 후 AdminLayout이 서버 값을 읽어 다시 적용하므로 재로그인해도 유지된다.
 */
export const THEME_STORAGE_KEY = 'cms-admin-theme';
export const SKIN_STORAGE_KEY = 'cms-admin-skin';

export type AdminTheme = 'light' | 'dark';
export type AdminSkin = 'light' | 'dark' | 'sunset';

export const SKIN_OPTIONS: ReadonlyArray<{
  value: AdminSkin;
  label: string;
  description: string;
}> = [
  { value: 'light', label: '라이트', description: '밝은 뉴트럴 작업 영역 (기본)' },
  { value: 'dark', label: '다크', description: '절제된 다크 작업 영역' },
  { value: 'sunset', label: '선셋', description: '따뜻한 종이 톤 작업 영역' },
];

export function isAdminSkin(value: unknown): value is AdminSkin {
  return value === 'light' || value === 'dark' || value === 'sunset';
}

export function resolveInitialTheme(
  stored: string | null | undefined,
  _prefersDark: boolean,
): AdminTheme {
  if (stored === 'dark' || stored === 'light') {
    return stored;
  }
  // 기본 테마는 라이트다. 저장된 개인 설정이 있을 때만 그 값을 따른다.
  return 'light';
}

export function resolveInitialSkin(
  stored: string | null | undefined,
  _prefersDark: boolean,
): AdminSkin {
  if (isAdminSkin(stored)) {
    return stored;
  }
  // 기본 스킨은 라이트. 개인 설정에서 다크/선셋으로 바꿀 수 있다.
  return 'light';
}

/** 스킨 변경 이벤트: 헤더 아이콘·개인 설정이 계정 저장 스킨 적용을 즉시 따라간다. */
export const SKIN_CHANGE_EVENT = 'cms-admin-skin-change';

export function onSkinChange(listener: (skin: AdminSkin) => void): () => void {
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<unknown>).detail;
    listener(isAdminSkin(detail) ? detail : currentSkin());
  };
  window.addEventListener(SKIN_CHANGE_EVENT, handler);
  return () => window.removeEventListener(SKIN_CHANGE_EVENT, handler);
}

/** 스킨을 문서에 실제 적용하고 캐시한다. 적용된 스킨을 반환한다. */
export function applySkin(skin: AdminSkin): AdminSkin {
  const root = document.documentElement;
  root.classList.toggle('dark', skin === 'dark');
  if (skin === 'sunset') {
    root.dataset.skin = 'sunset';
  } else {
    delete root.dataset.skin;
  }
  root.style.colorScheme = skin === 'dark' ? 'dark' : 'light';
  try {
    localStorage.setItem(SKIN_STORAGE_KEY, skin);
    localStorage.setItem(THEME_STORAGE_KEY, skin === 'dark' ? 'dark' : 'light');
  } catch {
    // 저장 실패(프라이빗 모드 등) 시에도 화면 적용은 유지한다.
  }
  window.dispatchEvent(new CustomEvent(SKIN_CHANGE_EVENT, { detail: skin }));
  return skin;
}

export function currentSkin(): AdminSkin {
  const root = document.documentElement;
  if (root.dataset.skin === 'sunset') {
    return 'sunset';
  }
  return root.classList.contains('dark') ? 'dark' : 'light';
}

/** 라이트/다크 빠른 토글용(헤더). 선셋 스킨에서는 다크로 전환된다. */
export function applyTheme(theme: AdminTheme): AdminTheme {
  applySkin(theme);
  return theme;
}

export function currentTheme(): AdminTheme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

/**
 * 초기 렌더 전 실행 스크립트(문자열). 저장된 스킨 → 시스템 선호 순으로
 * 클래스/속성을 먼저 붙여 다른 스킨 화면이 번쩍이지 않게 한다.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('${SKIN_STORAGE_KEY}');if(s!=='light'&&s!=='dark'&&s!=='sunset'){var t=localStorage.getItem('${THEME_STORAGE_KEY}');s=(t==='dark'||t==='light')?t:'light';}if(s==='dark'){document.documentElement.classList.add('dark');}if(s==='sunset'){document.documentElement.dataset.skin='sunset';}document.documentElement.style.colorScheme=s==='dark'?'dark':'light';}catch(e){}})();`;
