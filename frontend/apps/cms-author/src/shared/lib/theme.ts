/**
 * 관리자 다크 모드 테마 유틸.
 *
 * - `<html>`에 `dark` 클래스를 붙이면 globals.css의 `.dark` 변수·오버라이드가 적용된다.
 * - 선택값은 localStorage에 저장하고, 초기 깜빡임(FOUC) 방지를 위해
 *   루트 레이아웃에서 `THEME_INIT_SCRIPT`를 본문 렌더 전에 실행한다.
 */
export const THEME_STORAGE_KEY = 'cms-admin-theme';

export type AdminTheme = 'light' | 'dark';

export function resolveInitialTheme(
  stored: string | null | undefined,
  prefersDark: boolean,
): AdminTheme {
  if (stored === 'dark' || stored === 'light') {
    return stored;
  }
  return prefersDark ? 'dark' : 'light';
}

/** 테마를 문서에 실제 적용하고 저장한다. 적용된 테마를 반환한다. */
export function applyTheme(theme: AdminTheme): AdminTheme {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // 저장 실패(프라이빗 모드 등) 시에도 화면 적용은 유지한다.
  }
  return theme;
}

export function currentTheme(): AdminTheme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

/**
 * 초기 렌더 전 실행 스크립트(문자열). 저장값 → 시스템 선호 순으로
 * `dark` 클래스를 먼저 붙여 라이트 화면이 번쩍이지 않게 한다.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');if(t!=='dark'&&t!=='light'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}if(t==='dark'){document.documentElement.classList.add('dark');}document.documentElement.style.colorScheme=t;}catch(e){}})();`;
