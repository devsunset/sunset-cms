import { safeCssThemeUrl } from './css-theme-target';

/**
 * CSS 테마 실제 사이트 미리보기 모드.
 *
 * 관리 화면이 공개 사이트를 `?sunsetThemePreview=<64hex 해시>`로 열면
 * 해당 해시의 테마 CSS를 범위 적용 여부와 무관하게 강제 적용한다.
 * 해시는 백엔드가 저장된 테마 본문으로 만든 contentHash이며, 본문은
 * 기존 해시 URL(`/api/publish/css-theme/{hash}.css`)로만 내려간다.
 * 임의 URL·임의 CSS를 주입하는 경로는 없다.
 *
 * 내부 링크로 이동해도 미리보기가 유지되게 해시를 sessionStorage에
 * 보관하고, `?sunsetThemePreview=off`로 해제한다.
 */
export const CSS_THEME_PREVIEW_PARAM = 'sunsetThemePreview';
export const CSS_THEME_PREVIEW_STORAGE_KEY = 'sunset-css-theme-preview-hash';

const HASH_PATTERN = /^[0-9a-f]{64}$/;

export function isCssThemePreviewHash(value: unknown): value is string {
  return typeof value === 'string' && HASH_PATTERN.test(value);
}

/** 해시 -> 강제 적용할 테마 CSS URL. 형식이 틀리면 null(주입 차단). */
export function cssThemePreviewUrl(hash: unknown): string | null {
  if (!isCssThemePreviewHash(hash)) return null;
  return safeCssThemeUrl(`/api/publish/css-theme/${hash}.css`);
}

export type CssThemePreviewResolution = Readonly<{
  /** 강제 적용할 해시. null이면 미리보기 아님(정상 적용 해석). */
  hash: string | null;
  /** sessionStorage에 저장할 값. null이면 지운다. */
  store: string | null;
}>;

/**
 * URL 파라미터와 보관값을 합쳐 미리보기 상태를 정한다.
 * - 파라미터가 해시: 그 해시로 시작하고 보관한다.
 * - 파라미터가 off: 해제하고 보관값을 지운다.
 * - 파라미터가 없거나 형식이 틀림: 보관값이 유효하면 유지, 아니면 없음.
 *   (형식이 틀린 파라미터로 임의 CSS를 넣을 수는 없다.)
 */
export function resolveCssThemePreview(
  paramValue: string | null | undefined,
  storedValue: string | null | undefined,
): CssThemePreviewResolution {
  if (paramValue === 'off') {
    return { hash: null, store: null };
  }
  if (isCssThemePreviewHash(paramValue)) {
    return { hash: paramValue, store: paramValue };
  }
  if (isCssThemePreviewHash(storedValue)) {
    return { hash: storedValue, store: storedValue };
  }
  return { hash: null, store: null };
}
